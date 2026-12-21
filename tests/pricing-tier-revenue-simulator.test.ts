import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCsvReport,
  buildMarkdownSummary,
  computeRetentionMultiplier,
  createNewTier,
  DEFAULT_LEVERS,
  DEFAULT_TIERS,
  evaluateSnapshot,
  PRESETS,
  simulatePricing,
  validateSimulationInput,
  type PricingTier,
  type ScenarioLevers,
} from '../src/apps/pricing-tier-revenue-simulator/pricingSim.ts';

function approx(actual: number, expected: number, eps = 0.01, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${msg ? msg + ': ' : ''}expected ${actual} to be within ${eps} of ${expected}`,
  );
}

test('default 3-tier baseline computes exact MRR, ARR, ARPU, leakage, and Day-1 cash', () => {
  const result = simulatePricing(DEFAULT_TIERS, DEFAULT_LEVERS);
  const b = result.baseline;

  assert.equal(b.tiers.length, 3);
  approx(b.totalCustomers, 735, 0.001, 'total customers');
  approx(b.listMrr, 27715.0, 0.01, 'list MRR');
  approx(b.monthlyMrr, 16653.75, 0.01, 'monthly MRR');
  approx(b.annualMrr, 8725.2875, 0.01, 'annual MRR');
  approx(b.totalMrr, 25379.0375, 0.01, 'total MRR');
  approx(b.totalArr, 304548.45, 0.01, 'total ARR');
  approx(b.discountLeakageMrr, 2335.9625, 0.01, 'discount leakage MRR');
  approx(b.discountLeakageArr, 28031.55, 0.01, 'discount leakage ARR');
  approx(b.discountLeakagePct, 8.4285, 0.01, 'discount leakage %');
  approx(b.effectiveArpu, 34.5293, 0.01, 'effective ARPU');
  approx(b.upfrontCashMonth1, 121357.2, 0.02, 'Month 1 upfront cash');
  approx(b.deferredRevenueMonth1, 95978.1625, 0.02, 'Month 1 deferred revenue');
  assert.equal(b.projection12m.length, 12);
  assert.equal(result.deltas.mrr, 0);
  assert.equal(result.deltas.arr, 0);
  assert.equal(result.elasticityWarning, false);
  assert.equal(result.hasPriceHike, false);
});

test('annual push preset increases Day-1 cash and 12-month retention while revealing discount leakage trade-off', () => {
  const preset = PRESETS['annual-push'];
  const result = simulatePricing(preset.tiers, preset.levers);

  assert.ok(result.scenario.upfrontCashMonth1 > result.baseline.upfrontCashMonth1);
  assert.ok(result.scenario.annualRetentionPct > result.baseline.annualRetentionPct);
  assert.ok(result.scenario.discountLeakagePct > result.baseline.discountLeakagePct);
  assert.ok(result.scenario.totalMrr < result.baseline.totalMrr);
  // Steep blanket +5pp discount pulls cash to Month 1 but reduces 12m cumulative cash
  assert.ok(result.scenario.cumulativeCash12m < result.baseline.cumulativeCash12m);
  assert.equal(result.deltas.customers, 0);
  assert.equal(result.elasticityWarning, false);

  approx(result.scenario.totalMrr, 23441.88, 0.02, 'scenario MRR');
  approx(result.scenario.totalArr, 281302.5, 0.05, 'scenario ARR');
  approx(result.scenario.effectiveArpu, 31.89, 0.02, 'scenario effective ARPU');
  approx(result.scenario.discountLeakageArr, 51277.5, 0.05, 'scenario discount leakage ARR');
  approx(result.scenario.discountLeakagePct, 15.42, 0.02, 'scenario discount leakage %');
  approx(result.scenario.annualShareOfMrrPct, 52.6, 0.05, 'scenario annual share of MRR %');
  approx(result.scenario.upfrontCashMonth1, 159084.25, 0.05, 'scenario Month-1 upfront cash');
  approx(result.deltas.upfrontCashMonth1, 37727.05, 0.05, 'upfront cash delta');
  approx(result.scenario.annualRetentionPct, 70.62, 0.02, 'scenario annual retention %');
  approx(result.deltas.annualRetentionPctPp, 4.88, 0.02, 'retention delta pp');
  approx(result.baseline.cumulativeCash12m, 268526.83, 0.05, 'baseline 12m cash');
  approx(result.scenario.cumulativeCash12m, 256457.82, 0.05, 'scenario 12m cash');
  approx(result.deltas.cumulativeCash12m, -12069.0, 0.05, '12m cash delta');
});

test('price hike triggers elasticity drop-off warning when customer loss >= 5%', () => {
  const result = simulatePricing(DEFAULT_TIERS, {
    priceAdjustmentPct: 20,
    annualDiscountShiftPp: 0,
    annualAdoptionShiftPp: 0,
    elasticityFactor: 0.35,
  });

  // 20% hike * 0.35 elasticity = 7% customer drop-off -> 93% retained
  approx(result.scenario.retentionMultiplier, 0.93, 0.0001);
  approx(result.scenario.customerDropOffPct, 7, 0.001);
  approx(result.scenario.totalCustomers, 735 * 0.93, 0.001);
  // MRR scales by 1.2 * 0.93 = 1.116
  approx(result.scenario.totalMrr, result.baseline.totalMrr * 1.116, 0.02);
  assert.equal(result.hasPriceHike, true);
  assert.equal(result.elasticityWarning, true);
});

test('price hike with low drop-off (< 5%) does not trigger warning; price cut stays at 100% retention', () => {
  assert.equal(computeRetentionMultiplier(10, 0.35), 0.965);
  assert.equal(computeRetentionMultiplier(-20, 1.0), 1);
  assert.equal(computeRetentionMultiplier(0, 1.5), 1);
  assert.equal(computeRetentionMultiplier(60, 1.5), 0.25); // clamped floor

  const mildHike = simulatePricing(DEFAULT_TIERS, {
    priceAdjustmentPct: 10,
    annualDiscountShiftPp: 0,
    annualAdoptionShiftPp: 0,
    elasticityFactor: 0.35,
  });
  assert.equal(mildHike.hasPriceHike, true);
  assert.equal(mildHike.elasticityWarning, false);

  const cut = simulatePricing(DEFAULT_TIERS, {
    priceAdjustmentPct: -20,
    annualDiscountShiftPp: 0,
    annualAdoptionShiftPp: 0,
    elasticityFactor: 0.8,
  });
  assert.equal(cut.hasPriceHike, false);
  assert.equal(cut.elasticityWarning, false);
  approx(cut.scenario.totalMrr, cut.baseline.totalMrr * 0.8, 0.02);
});

test('levers clamp annual discount (0–50%) and annual adoption (0–100%) per tier', () => {
  const extremes: PricingTier[] = [
    {
      id: 't1',
      name: 'Low',
      monthlyPrice: 10,
      annualDiscountPct: 5,
      customers: 100,
      annualAdoptionPct: 10,
      monthlyChurnPct: 2,
      grossMarginPct: 80,
    },
    {
      id: 't2',
      name: 'High',
      monthlyPrice: 100,
      annualDiscountPct: 45,
      customers: 10,
      annualAdoptionPct: 90,
      monthlyChurnPct: 1,
      grossMarginPct: 90,
    },
  ];

  const up = evaluateSnapshot(extremes, {
    priceAdjustmentPct: 0,
    annualDiscountShiftPp: 20,
    annualAdoptionShiftPp: 40,
    elasticityFactor: 0,
  });
  assert.equal(up.tiers[0].annualDiscountPct, 25);
  assert.equal(up.tiers[1].annualDiscountPct, 50); // clamped max
  assert.equal(up.tiers[1].annualAdoptionPct, 100); // clamped max

  const down = evaluateSnapshot(extremes, {
    priceAdjustmentPct: 0,
    annualDiscountShiftPp: -20,
    annualAdoptionShiftPp: -30,
    elasticityFactor: 0,
  });
  assert.equal(down.tiers[0].annualDiscountPct, 0); // clamped min
  assert.equal(down.tiers[0].annualAdoptionPct, 0); // clamped min
});

test('validation catches tier count bounds, empty names, out-of-range fields, and invalid levers', () => {
  assert.equal(validateSimulationInput(DEFAULT_TIERS, DEFAULT_LEVERS).length, 0);

  const singleTierErrors = validateSimulationInput([DEFAULT_TIERS[0]], DEFAULT_LEVERS);
  assert.ok(singleTierErrors.some((e) => e.code === 'errTierCount'));

  const sixTiers = [...DEFAULT_TIERS, createNewTier(3, 'Tier'), createNewTier(4, 'Tier'), createNewTier(5, 'Tier')];
  assert.ok(validateSimulationInput(sixTiers, DEFAULT_LEVERS).some((e) => e.code === 'errTierCount'));

  const badTiers: PricingTier[] = [
    {
      id: 'b1',
      name: '   ',
      monthlyPrice: 0,
      annualDiscountPct: 75,
      customers: -5,
      annualAdoptionPct: 120,
      monthlyChurnPct: 60,
      grossMarginPct: -1,
    },
    DEFAULT_TIERS[1],
  ];
  const badLevers: ScenarioLevers = {
    priceAdjustmentPct: 100,
    annualDiscountShiftPp: -30,
    annualAdoptionShiftPp: 50,
    elasticityFactor: 2.5,
  };
  const errs = validateSimulationInput(badTiers, badLevers);
  const codes = new Set(errs.map((e) => e.code));

  for (const expected of [
    'errTierName',
    'errTierPrice',
    'errTierDiscount',
    'errTierCustomers',
    'errTierAdoption',
    'errTierChurn',
    'errTierMargin',
    'errLeverPrice',
    'errLeverDiscount',
    'errLeverAdoption',
    'errLeverElasticity',
  ]) {
    assert.ok(codes.has(expected as typeof errs[number]['code']), `missing error ${expected}`);
  }
});

test('zero customers produces safe finite metrics without NaN or Infinity', () => {
  const zeroTiers: PricingTier[] = [
    { ...DEFAULT_TIERS[0], customers: 0 },
    { ...DEFAULT_TIERS[1], customers: 0 },
  ];
  const res = simulatePricing(zeroTiers, {
    priceAdjustmentPct: 15,
    annualDiscountShiftPp: 5,
    annualAdoptionShiftPp: 10,
    elasticityFactor: 0.4,
  });

  assert.equal(res.baseline.totalMrr, 0);
  assert.equal(res.baseline.effectiveArpu, 0);
  assert.equal(res.baseline.discountLeakagePct, 0);
  assert.equal(res.baseline.annualRetentionPct, 0);
  assert.equal(res.deltas.mrrPct, 0);
  assert.ok(Number.isFinite(res.scenario.cumulativeCash12m));
});

test('12-month cash projection matches sum of monthly cash flows and accounts for upfront annual billing', () => {
  const res = simulatePricing(DEFAULT_TIERS, DEFAULT_LEVERS);
  const proj = res.baseline.projection12m;

  // Month 1 cash collected equals upfrontCashMonth1
  approx(proj[0].cashCollected, res.baseline.upfrontCashMonth1, 0.01);
  // Cumulative cash monotonically increases
  for (let i = 1; i < proj.length; i += 1) {
    assert.ok(proj[i].cumulativeCash >= proj[i - 1].cumulativeCash);
    // Month 2+ cash is strictly less than Month 1 cash (no annual upfront burst)
    assert.ok(proj[i].cashCollected < proj[0].cashCollected);
    // Month 2+ monthly cash decays due to monthly churn
    if (i >= 2) {
      assert.ok(proj[i].cashCollected <= proj[i - 1].cashCollected);
    }
  }
  approx(proj[11].cumulativeCash, res.baseline.cumulativeCash12m, 0.01);
});

test('markdown summary and CSV export include key metrics, tiers, and safe CSV escaping', () => {
  const tiers: PricingTier[] = [
    { ...DEFAULT_TIERS[0], name: 'Starter, "Core"' },
    DEFAULT_TIERS[1],
  ];
  const res = simulatePricing(tiers, PRESETS['annual-push'].levers);

  const md = buildMarkdownSummary(res, PRESETS['annual-push'].levers);
  assert.ok(md.includes('Starter, "Core"'));
  assert.ok(md.includes('MRR (Normalized)'));
  assert.ok(md.includes('12-Month Cumulative Cash'));

  const csv = buildCsvReport(res);
  assert.ok(csv.includes('"Starter, ""Core"""'));
  assert.ok(csv.includes('summary,mrr,'));
  assert.ok(csv.includes('cash_12m,month_12,12,'));
});
