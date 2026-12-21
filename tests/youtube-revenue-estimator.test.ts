import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildProjectionCsv,
  buildSummaryText,
  calculateRevenue,
  CREATOR_PRESETS,
  csvCell,
  DEFAULT_INPUT,
  GEO_MULTIPLIERS,
  MONTHLY_SEASONALITY,
  NICHE_BENCHMARKS,
  type RevenueInput,
} from '../src/apps/youtube-revenue-estimator/revenue.ts';

test('catalog integrity: 12 niches, 5 geos, 4 presets, seasonality averages exactly 1.00', () => {
  assert.equal(NICHE_BENCHMARKS.length, 12);
  assert.equal(GEO_MULTIPLIERS.length, 5);
  assert.equal(CREATOR_PRESETS.length, 4);
  assert.equal(MONTHLY_SEASONALITY.length, 12);

  for (const niche of NICHE_BENCHMARKS) {
    assert.ok(niche.rpm.low > 0 && niche.rpm.low < niche.rpm.mid && niche.rpm.mid < niche.rpm.high);
  }

  const seasonSum = MONTHLY_SEASONALITY.reduce((acc, v) => acc + v, 0);
  assert.ok(Math.abs(seasonSum - 12) < 1e-9, `Expected seasonality sum 12, got ${seasonSum}`);
  assert.ok(MONTHLY_SEASONALITY[0] < 0.85, 'Expected Q1 Jan dip');
  assert.ok(MONTHLY_SEASONALITY[11] > 1.25, 'Expected Q4 Dec holiday surge');
});

test('worked example: Growing Tech Channel preset matches every documented figure exactly', () => {
  const res = calculateRevenue(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  const v = res.value;

  // Effective long-form RPM & implied advertiser CPM
  assert.deepEqual(v.effectiveRpm, { low: 7, mid: 13, high: 22 });
  assert.equal(v.impliedCpmMid, 39.39);
  assert.deepEqual(v.effectiveShortsRpm, { low: 0.07, mid: 0.1, high: 0.13 });

  // Sponsorship deal pricing
  assert.equal(v.sponsorGrossPerDeal, 750);
  assert.equal(v.sponsorNetPerDeal, 750);
  assert.equal(v.expectedSponsorDeals, 2.1);

  // Memberships
  assert.equal(v.paidMembers, 67.5);

  // Expected monthly stream breakdown
  assert.deepEqual(v.streams.mid, {
    adsense: 1560,
    shorts: 8,
    sponsorships: 1575,
    memberships: 236.25,
    affiliates: 300,
    total: 3679.25,
  });

  // Low & High totals
  assert.equal(v.streams.low.total, 2425.85);
  assert.equal(v.streams.high.total, 5307.65);

  // Blended RPM
  assert.equal(v.blendedRpmMid, 30.66);

  // 12-month seasonal total & extremes
  assert.equal(v.annualTotal, 44151);
  assert.equal(v.troughMonth.monthIndex, 0);
  assert.equal(v.troughMonth.total, 3334.29);
  assert.equal(v.peakMonth.monthIndex, 11);
  assert.equal(v.peakMonth.total, 4149.65);

  // Reverse Income Goal Solver ($5,000 target)
  assert.equal(v.goalSolver.adsenseOnlyViews, 384616);
  assert.equal(v.goalSolver.blendedViews, 166033);
  assert.equal(v.goalSolver.viewsSaved, 384616 - 166033);
  assert.equal(v.goalSolver.coveredByMemberships, false);
});

test('all 4 creator presets calculate cleanly with Low <= Expected <= High', () => {
  for (const preset of CREATOR_PRESETS) {
    const res = calculateRevenue(preset.input);
    assert.equal(res.ok, true, `Preset ${preset.id} failed`);
    if (!res.ok) continue;
    assert.ok(res.value.streams.low.total <= res.value.streams.mid.total);
    assert.ok(res.value.streams.mid.total <= res.value.streams.high.total);
    assert.ok(res.value.annualTotal > 0);
  }
});

test('geography, monetized playback %, creator share, agency cut, and seasonality scale accurately', () => {
  const base = calculateRevenue(DEFAULT_INPUT);
  assert.equal(base.ok, true);
  if (!base.ok) return;

  const q4Input: RevenueInput = {
    ...DEFAULT_INPUT,
    seasonality: 1.35,
    geo: 'seaIndia',
    agencyCutPct: 20,
    monetizedPlaybackPct: 80,
    creatorSharePct: 55,
  };
  const mod = calculateRevenue(q4Input);
  assert.equal(mod.ok, true);
  if (!mod.ok) return;

  // Effective mid RPM: 13 * 0.14 * (80/60) * 1.35 = 3.276 -> rounded 3.28
  assert.equal(mod.value.effectiveRpm.mid, 3.28);
  // Sponsor net per deal drops 20%: 750 * 0.8 = 600
  assert.equal(mod.value.sponsorNetPerDeal, 600);
});

test('zero views edge case does not divide by zero or return NaN', () => {
  const zeroInput: RevenueInput = {
    ...DEFAULT_INPUT,
    monthlyViews: 0,
    shortsViews: 0,
    sponsorViewsPerVideo: 0,
    sponsoredVideosPerMonth: 0,
    subscribers: 0,
  };
  const res = calculateRevenue(zeroInput);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value.streams.mid.total, 0);
  assert.equal(res.value.blendedRpmMid, 0);
  assert.equal(res.value.sharesMid.adsense, 0);
  assert.ok(Number.isFinite(res.value.goalSolver.adsenseOnlyViews));
});

test('goal solver marks goal covered when memberships alone meet or exceed target', () => {
  const highMembers: RevenueInput = {
    ...DEFAULT_INPUT,
    subscribers: 500_000,
    membershipConversionPct: 1,
    membershipTierPrice: 10,
    platformFeePct: 30,
    targetMonthlyIncome: 1000,
  };
  const res = calculateRevenue(highMembers);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value.goalSolver.coveredByMemberships, true);
  assert.equal(res.value.goalSolver.blendedViews, 0);
});

test('strict input bounds reject invalid values with typed error codes', () => {
  const cases: Array<[Partial<RevenueInput>, string]> = [
    [{ monthlyViews: Number.NaN }, 'invalidNumber'],
    [{ monthlyViews: -1 }, 'monthlyViewsOutOfRange'],
    [{ shortsViews: 2_000_000_000 }, 'shortsViewsOutOfRange'],
    [{ monetizedPlaybackPct: 39 }, 'monetizedPctOutOfRange'],
    [{ monetizedPlaybackPct: 86 }, 'monetizedPctOutOfRange'],
    [{ creatorSharePct: 40 }, 'creatorShareOutOfRange'],
    [{ seasonality: 0.5 }, 'seasonalityOutOfRange'],
    [{ shortsRpm: 0.01 }, 'shortsRpmOutOfRange'],
    [{ shortsRpm: 0.25 }, 'shortsRpmOutOfRange'],
    [{ sponsorCpm: 10 }, 'sponsorCpmOutOfRange'],
    [{ sponsorCpm: 60 }, 'sponsorCpmOutOfRange'],
    [{ sponsoredVideosPerMonth: 31 }, 'sponsorVideosOutOfRange'],
    [{ sponsorFillRatePct: 105 }, 'sponsorFillOutOfRange'],
    [{ agencyCutPct: 30 }, 'agencyCutOutOfRange'],
    [{ membershipConversionPct: 6 }, 'membershipConversionOutOfRange'],
    [{ membershipTierPrice: 0 }, 'membershipTierOutOfRange'],
    [{ platformFeePct: 40 }, 'platformFeeOutOfRange'],
    [{ affiliatePer1kViews: 51 }, 'affiliateOutOfRange'],
    [{ targetMonthlyIncome: 50 }, 'targetIncomeOutOfRange'],
  ];

  for (const [patch, expectedCode] of cases) {
    const res = calculateRevenue({ ...DEFAULT_INPUT, ...patch });
    assert.equal(res.ok, false, `Expected failure ${expectedCode}`);
    if (!res.ok) {
      assert.equal(res.code, expectedCode);
    }
  }
});

test('CSV export escapes formula injection and includes 12 months + annual total row', () => {
  assert.equal(csvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(csvCell('+cmd'), "'+cmd");
  assert.equal(csvCell('-100'), "'-100");
  assert.equal(csvCell('@evil'), "'@evil");
  assert.equal(csvCell('hello, "world"'), '"hello, ""world"""');

  const res = calculateRevenue(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const headers = ['Month', 'Index', 'AdSense', 'Shorts', 'Sponsorships', 'Memberships', 'Affiliates', 'Total'];
  const csv = buildProjectionCsv(res.value, months, headers, 'Annual Total');
  const lines = csv.split('\n');
  assert.equal(lines.length, 14); // 1 header + 12 months + 1 total
  assert.ok(lines[1].startsWith('Jan,0.78,'));
  assert.ok(lines[12].startsWith('Dec,1.30,'));
  assert.ok(lines[13].endsWith(',44151.00'));
});

test('summary text builder includes key figures and disclaimer', () => {
  const res = calculateRevenue(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const summary = buildSummaryText(DEFAULT_INPUT, res.value, 'Tech & SaaS', 'Tier-1', {
    title: 'Summary',
    disclaimer: 'Estimates only',
    niche: 'Niche',
    geo: 'Geo',
    monthlyViews: 'Views',
    shortsViews: 'Shorts',
    effectiveRpm: 'RPM',
    blendedRpm: 'Blended',
    low: 'Low',
    expected: 'Expected',
    high: 'High',
    annual: 'Annual',
    goalHeading: 'Goal',
    adsenseOnly: 'AdSense only',
    blended: 'Blended',
    adsense: 'AdSense',
    shorts: 'Shorts',
    sponsorships: 'Sponsors',
    memberships: 'Members',
    affiliates: 'Affiliates',
  });
  assert.ok(summary.includes('$3,679.25/mo'));
  assert.ok(summary.includes('$44,151.00'));
  assert.ok(summary.includes('384,616'));
  assert.ok(summary.includes('166,033'));
  assert.ok(summary.includes('Estimates only'));
});
