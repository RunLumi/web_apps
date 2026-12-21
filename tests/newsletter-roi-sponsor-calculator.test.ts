import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildProjectionCsv,
  buildRateCardSummaryText,
  buildSponsorInputFromCreator,
  buildSponsorSummaryText,
  calculateCreatorRateCard,
  calculateSponsorRoi,
  CREATOR_PRESETS,
  csvEscapeCell,
  DEFAULT_CREATOR_INPUT,
  DEFAULT_SPONSOR_INPUT,
  NICHE_BENCHMARKS,
  PLACEMENT_MULTIPLIERS,
  PRESET_ORDER,
  validateCreatorInput,
  validateSponsorInput,
} from '../src/apps/newsletter-roi-sponsor-calculator/newsletter.ts';

function assertClose(actual: number, expected: number, tolerance = 0.01, label = ''): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label ? label + ': ' : ''}expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

test('default B2B SaaS Weekly (15k) worked example matches exact rate card math', () => {
  const res = calculateCreatorRateCard(DEFAULT_CREATOR_INPUT);

  assertClose(res.effectiveOpenRatePct, 36, 0.001, 'effectiveOpenRatePct');
  assertClose(res.mppInflatedOpenRatePct, 9, 0.001, 'mppInflatedOpenRatePct');
  assertClose(res.reportedOpens, 6750, 0.01, 'reportedOpens');
  assertClose(res.verifiedOpens, 5400, 0.01, 'verifiedOpens');
  assertClose(res.mppInflatedOpens, 1350, 0.01, 'mppInflatedOpens');
  assertClose(res.estimatedClicks, 216, 0.01, 'estimatedClicks');

  assertClose(res.lowRate, 205.2, 0.01, 'lowRate');
  assertClose(res.fairRate, 297.0, 0.01, 'fairRate');
  assertClose(res.premiumRate, 421.2, 0.01, 'premiumRate');
  assertClose(res.eCpmOpens, 55.0, 0.01, 'eCpmOpens');
  assertClose(res.eCpmSubscribers, 19.8, 0.01, 'eCpmSubscribers');
  assert.ok(res.eCpc !== null);
  assertClose(res.eCpc, 1.375, 0.001, 'eCpc');

  assertClose(res.filledIssuesPerMonth, 3.2, 0.001, 'filledIssuesPerMonth');
  assertClose(res.grossMonthlyRevenue, 950.4, 0.01, 'grossMonthlyRevenue');
  assertClose(res.netMonthlyProfit, 801.4, 0.01, 'netMonthlyProfit');
  assertClose(res.annualGrossRevenue, 11404.8, 0.01, 'annualGrossRevenue');
  assertClose(res.annualNetProfit, 9616.8, 0.01, 'annualNetProfit');
  assertClose(res.profitMarginPct, 84.32, 0.02, 'profitMarginPct');
  assertClose(res.revenuePerSubscriberMonthly, 0.06336, 0.0005, 'revenuePerSubscriberMonthly');
  assert.ok(res.breakEvenIssuesPerMonth !== null);
  assertClose(res.breakEvenIssuesPerMonth, 0.502, 0.005, 'breakEvenIssuesPerMonth');

  assert.equal(res.bundles.length, 4);
  assertClose(res.bundles[0].totalPrice, 297.0, 0.01, '1x total');
  assertClose(res.bundles[1].perIssue, 267.3, 0.01, '4x per issue');
  assertClose(res.bundles[1].totalPrice, 1069.2, 0.01, '4x total');
  assertClose(res.bundles[1].savings, 118.8, 0.01, '4x savings');
  assertClose(res.bundles[2].perIssue, 252.45, 0.01, '8x per issue');
  assertClose(res.bundles[2].totalPrice, 2019.6, 0.01, '8x total');
  assertClose(res.bundles[3].perIssue, 237.6, 0.01, '12x per issue');
  assertClose(res.bundles[3].totalPrice, 2851.2, 0.01, '12x total');
  assertClose(res.bundles[3].savings, 712.8, 0.01, '12x savings');

  assert.equal(res.projection.length, 12);
  assert.equal(res.projection[0].month, 1);
  assertClose(res.projection[0].subscribers, 15000, 0.01, 'M1 subscribers');
  assertClose(res.projection[0].netProfit, 801.4, 0.01, 'M1 netProfit');
  assert.equal(res.projection[11].month, 12);
  assertClose(res.projection[11].subscribers, 24113.17, 0.5, 'M12 subscribers');
  assertClose(res.projection[11].grossRevenue, 1527.81, 0.1, 'M12 grossRevenue');
  assertClose(res.projection[11].netProfit, 1378.81, 0.1, 'M12 netProfit');
  assertClose(res.projection[11].cumulativeNetProfit, 12833.02, 0.5, 'M12 cumulative');
});

test('Apple MPP toggle restores raw reported open rate and scales pricing proportionally', () => {
  const withMpp = calculateCreatorRateCard({ ...DEFAULT_CREATOR_INPUT, mppAdjust: true, mppHaircutPct: 20 });
  const withoutMpp = calculateCreatorRateCard({ ...DEFAULT_CREATOR_INPUT, mppAdjust: false, mppHaircutPct: 20 });

  assertClose(withoutMpp.effectiveOpenRatePct, 45, 0.001);
  assertClose(withoutMpp.mppInflatedOpens, 0, 0.001);
  assertClose(withoutMpp.verifiedOpens, 6750, 0.01);
  assertClose(withMpp.fairRate / withoutMpp.fairRate, 0.8, 0.001);
  assertClose(withMpp.estimatedClicks / withoutMpp.estimatedClicks, 0.8, 0.001);
});

test('placement multipliers scale CPM and issue flat rates accurately', () => {
  const primary = calculateCreatorRateCard({ ...DEFAULT_CREATOR_INPUT, placement: 'primary' });
  const secondary = calculateCreatorRateCard({ ...DEFAULT_CREATOR_INPUT, placement: 'secondary' });
  const dedicated = calculateCreatorRateCard({ ...DEFAULT_CREATOR_INPUT, placement: 'dedicated' });

  assertClose(
    secondary.fairRate,
    primary.fairRate * PLACEMENT_MULTIPLIERS.secondary.multiplier,
    0.01,
    'secondary fairRate',
  );
  assertClose(
    dedicated.fairRate,
    primary.fairRate * PLACEMENT_MULTIPLIERS.dedicated.multiplier,
    0.01,
    'dedicated fairRate',
  );
  assertClose(
    dedicated.eCpmOpens,
    NICHE_BENCHMARKS['b2b-saas'].cpmFair * PLACEMENT_MULTIPLIERS.dedicated.multiplier,
    0.01,
    'dedicated eCPM',
  );
});

test('all 4 presets are valid and produce positive fair rates and 12-month curves', () => {
  assert.equal(PRESET_ORDER.length, 4);
  for (const id of PRESET_ORDER) {
    const preset = CREATOR_PRESETS[id];
    assert.deepEqual(validateCreatorInput(preset.creator), [], `preset ${id} validation`);
    const res = calculateCreatorRateCard(preset.creator);
    assert.ok(res.lowRate < res.fairRate && res.fairRate < res.premiumRate);
    assert.equal(res.projection.length, 12);
    assert.ok(res.projection[11].subscribers > res.projection[0].subscribers);
  }
});

test('Sponsor ROI default worked example matches exact funnel and break-even math', () => {
  const res = calculateSponsorRoi(DEFAULT_SPONSOR_INPUT);

  assertClose(res.clicks, 216, 0.01, 'clicks');
  assertClose(res.customers, 8.64, 0.001, 'customers');
  assertClose(res.revenue, 1555.2, 0.01, 'revenue');
  assertClose(res.grossProfit, 1166.4, 0.01, 'grossProfit');
  assertClose(res.netProfit, 869.4, 0.01, 'netProfit');
  assertClose(res.roiPct, 292.73, 0.05, 'roiPct');
  assertClose(res.roas, 5.236, 0.005, 'roas');
  assert.ok(res.cpc !== null && res.cpa !== null && res.breakEvenConversionPct !== null);
  assertClose(res.cpc, 1.375, 0.001, 'cpc');
  assertClose(res.cpa, 34.375, 0.005, 'cpa');
  assertClose(res.cpm, 55.0, 0.01, 'cpm');
  assertClose(res.marginPerCustomer, 135.0, 0.01, 'marginPerCustomer');
  assertClose(res.breakEvenCustomers, 2.2, 0.001, 'breakEvenCustomers');
  assertClose(res.breakEvenCtrPct, 1.0185, 0.002, 'breakEvenCtrPct');
  assertClose(res.breakEvenConversionPct, 1.0185, 0.002, 'breakEvenConversionPct');
  assert.equal(res.isProfitable, true);
  assert.equal(res.verdict, 'strong');
});

test('Sponsor ROI verdict classifies positive, near-even, and loss campaigns correctly', () => {
  const positive = calculateSponsorRoi({
    adFee: 500,
    impressions: 5000,
    ctrPct: 3,
    conversionPct: 4,
    aov: 150,
    grossMarginPct: 70,
  }); // revenue 900, gross 630, net 130 (26% ROI)
  assert.equal(positive.verdict, 'positive');
  assert.equal(positive.isProfitable, true);

  const nearEven = calculateSponsorRoi({
    adFee: 1000,
    impressions: 5000,
    ctrPct: 3,
    conversionPct: 4,
    aov: 200,
    grossMarginPct: 70,
  }); // revenue 1200, gross 840, net -160 (-16% ROI)
  assert.equal(nearEven.verdict, 'near-even');
  assert.equal(nearEven.isProfitable, false);

  const loss = calculateSponsorRoi({
    adFee: 2000,
    impressions: 5000,
    ctrPct: 2,
    conversionPct: 2,
    aov: 100,
    grossMarginPct: 60,
  }); // revenue 200, gross 120, net -1880 (-94% ROI)
  assert.equal(loss.verdict, 'loss');
  assert.equal(loss.isProfitable, false);
});

test('zero fill rate handles profit margin gracefully without NaN', () => {
  const res = calculateCreatorRateCard({ ...DEFAULT_CREATOR_INPUT, fillRatePct: 0 });
  assert.equal(res.grossMonthlyRevenue, 0);
  assert.equal(res.netMonthlyProfit, -149);
  assert.equal(res.profitMarginPct, 0);
  assert.ok(Number.isFinite(res.projection[11].cumulativeNetProfit));
});

test('high churn greater than growth reduces subscribers without going negative', () => {
  const res = calculateCreatorRateCard({
    ...DEFAULT_CREATOR_INPUT,
    monthlyGrowthPct: 1,
    monthlyChurnPct: 15,
  });
  assert.ok(res.projection[11].subscribers > 0);
  assert.ok(res.projection[11].subscribers < res.projection[0].subscribers);
});

test('validation rejects out-of-bounds and non-finite inputs', () => {
  assert.ok(validateCreatorInput({ ...DEFAULT_CREATOR_INPUT, subscribers: 50 }).includes('errSubscribers'));
  assert.ok(validateCreatorInput({ ...DEFAULT_CREATOR_INPUT, subscribers: Number.NaN }).includes('errSubscribers'));
  assert.ok(validateCreatorInput({ ...DEFAULT_CREATOR_INPUT, openRatePct: 0 }).includes('errOpenRate'));
  assert.ok(validateCreatorInput({ ...DEFAULT_CREATOR_INPUT, openRatePct: 101 }).includes('errOpenRate'));
  assert.ok(validateCreatorInput({ ...DEFAULT_CREATOR_INPUT, mppHaircutPct: 60 }).includes('errMppHaircut'));
  assert.ok(validateCreatorInput({ ...DEFAULT_CREATOR_INPUT, ctrPct: 0 }).includes('errCtr'));
  assert.ok(validateCreatorInput({ ...DEFAULT_CREATOR_INPUT, sendsPerMonth: 40 }).includes('errSends'));
  assert.ok(validateCreatorInput({ ...DEFAULT_CREATOR_INPUT, fillRatePct: -5 }).includes('errFillRate'));
  assert.ok(validateCreatorInput({ ...DEFAULT_CREATOR_INPUT, espCostMonthly: -1 }).includes('errEspCost'));
  assert.ok(validateCreatorInput({ ...DEFAULT_CREATOR_INPUT, monthlyGrowthPct: 80 }).includes('errGrowth'));
  assert.ok(validateCreatorInput({ ...DEFAULT_CREATOR_INPUT, monthlyChurnPct: 40 }).includes('errChurn'));

  assert.ok(validateSponsorInput({ ...DEFAULT_SPONSOR_INPUT, adFee: 0 }).includes('errAdFee'));
  assert.ok(validateSponsorInput({ ...DEFAULT_SPONSOR_INPUT, impressions: 50 }).includes('errImpressions'));
  assert.ok(validateSponsorInput({ ...DEFAULT_SPONSOR_INPUT, ctrPct: 50 }).includes('errSponsorCtr'));
  assert.ok(validateSponsorInput({ ...DEFAULT_SPONSOR_INPUT, conversionPct: 0 }).includes('errConversion'));
  assert.ok(validateSponsorInput({ ...DEFAULT_SPONSOR_INPUT, aov: -10 }).includes('errAov'));
  assert.ok(validateSponsorInput({ ...DEFAULT_SPONSOR_INPUT, grossMarginPct: 120 }).includes('errGrossMargin'));
});

test('buildSponsorInputFromCreator transfers fair rate, verified opens, and CTR cleanly', () => {
  const creatorRes = calculateCreatorRateCard(DEFAULT_CREATOR_INPUT);
  const synced = buildSponsorInputFromCreator(DEFAULT_CREATOR_INPUT, creatorRes, {
    ...DEFAULT_SPONSOR_INPUT,
    aov: 250,
    conversionPct: 3.5,
    grossMarginPct: 80,
  });
  assertClose(synced.adFee, 297, 0.01);
  assert.equal(synced.impressions, 5400);
  assert.equal(synced.ctrPct, 4.0);
  assert.equal(synced.aov, 250);
  assert.equal(synced.conversionPct, 3.5);
  assert.equal(synced.grossMarginPct, 80);
});

test('CSV export neutralizes spreadsheet formula injection while keeping numeric negatives clean', () => {
  assert.equal(csvEscapeCell('=SUM(A1:A2)'), '"\'=SUM(A1:A2)"');
  assert.equal(csvEscapeCell('+cmd|calc'), '"\'+cmd|calc"');
  assert.equal(csvEscapeCell('@IMPORTXML()'), '"\'@IMPORTXML()"');
  assert.equal(csvEscapeCell('-1+1'), '"\'-1+1"');
  assert.equal(csvEscapeCell('-149.00'), '-149.00');
  assert.equal(csvEscapeCell('Hello, "World"'), '"Hello, ""World"""');

  const res = calculateCreatorRateCard({ ...DEFAULT_CREATOR_INPUT, fillRatePct: 0 });
  const csv = buildProjectionCsv(res.projection, {
    month: '=Month',
    subscribers: 'Subscribers',
    verifiedOpens: 'Verified opens',
    fairRate: 'Fair rate',
    grossRevenue: 'Gross rev',
    espCost: 'ESP cost',
    netProfit: 'Net profit',
    cumulativeProfit: 'Cumulative',
  });
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 13);
  assert.ok(lines[0].startsWith('"\'=Month"'));
  assert.ok(lines[1].includes('-149.00'));
});

test('summary builders produce structured localized text without empty output', () => {
  const cRes = calculateCreatorRateCard(DEFAULT_CREATOR_INPUT);
  const card = buildRateCardSummaryText(
    DEFAULT_CREATOR_INPUT,
    cRes,
    'B2B / SaaS',
    'Primary Ad',
    {
      heading: 'RATE CARD',
      nicheLine: 'Niche',
      placementLine: 'Placement',
      audienceLine: 'Audience',
      verifiedOpensLine: 'Opens',
      estimatedClicksLine: 'Clicks',
      mppAdjustedTag: 'MPP adjusted',
      ratesHeading: 'Rates',
      lowLabel: 'Low',
      fairLabel: 'Fair',
      premiumLabel: 'Premium',
      ecpmOpensLabel: 'eCPM',
      ecpmSubsLabel: 'eCPM subs',
      ecpcLabel: 'eCPC',
      bundlesHeading: 'Bundles',
      bundleItemFormat: (i, d, p, t) => `${i}x (${d}%): ${p} / ${t}`,
      economicsHeading: 'Economics',
      monthlyGrossLabel: 'Gross',
      monthlyNetLabel: 'Net',
      annualNetLabel: 'Annual',
      subscribersUnit: 'subscribers',
      naValue: 'N/A',
    },
    (n) => `$${n.toFixed(2)}`,
    (n) => String(Math.round(n)),
    (pct) => `${pct.toFixed(1)}%`,
  );
  assert.ok(card.includes('RATE CARD'));
  assert.ok(card.includes('$297.00'));
  assert.ok(card.includes('12x (20%): $237.60 / $2851.20'));

  const sRes = calculateSponsorRoi(DEFAULT_SPONSOR_INPUT);
  const brief = buildSponsorSummaryText(
    DEFAULT_SPONSOR_INPUT,
    sRes,
    {
      heading: 'ROI BRIEF',
      feeLabel: 'Fee',
      impressionsLabel: 'Opens',
      clicksLabel: 'Clicks',
      customersLabel: 'Customers',
      revenueLabel: 'Revenue',
      grossProfitLabel: 'Gross',
      netProfitLabel: 'Net',
      roiLabel: 'ROI',
      roasLabel: 'ROAS',
      cpaLabel: 'CPA',
      breakEvenHeading: 'Break-even',
      breakEvenCtrLabel: 'BE CTR',
      breakEvenConvLabel: 'BE Conv',
      breakEvenCustLabel: 'BE Cust',
      naValue: 'N/A',
    },
    (n) => `$${n.toFixed(2)}`,
    (n, d = 2) => n.toFixed(d),
    (pct) => `${pct.toFixed(2)}%`,
  );
  assert.ok(brief.includes('ROI BRIEF'));
  assert.ok(brief.includes('$869.40'));
  assert.ok(brief.includes('5.24x'));
});
