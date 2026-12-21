import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExecutiveSummary,
  buildProfitCurve,
  buildReportCsv,
  calculateRoas,
  CURVE_ROAS_MAX,
  CURVE_ROAS_MIN,
  CURVE_STEPS,
  DEFAULT_INPUT,
  INDUSTRY_PRESETS,
  type RoasInput,
} from '../src/apps/roas-cpa-breakeven-calculator/roas.ts';

const approx = (actual: number, expected: number, tolerance = 0.01, msg?: string) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${msg ?? 'Mismatch'}: expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
};

test('DTC Apparel worked example matches exact unit economics and funnel math', () => {
  const res = calculateRoas(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const d = res.data;
  assert.equal(d.mode, 'ecommerce');
  approx(d.netRevenuePerOrder, 78.2, 0.001, 'Net revenue per order');
  approx(d.paymentFeePerOrder, 2.765, 0.001, 'Payment fee per order');
  approx(d.totalVariableCostPerOrder, 36.265, 0.001, 'Variable cost per order');
  approx(d.contributionMargin, 41.935, 0.001, 'Contribution margin');
  approx(d.contributionMarginRatio * 100, 49.335, 0.01, 'Contribution margin %');
  approx(d.breakEvenRoas, 2.027, 0.005, 'Break-even ROAS');
  approx(d.maxAllowableCpa, 41.935, 0.001, 'Max allowable CPA');
  approx(d.targetRoas ?? 0, 2.912, 0.005, 'Target ROAS');
  approx(d.targetCpa ?? 0, 29.185, 0.005, 'Target CPA');
  assert.equal(d.targetReachable, true);

  // Funnel
  approx(d.clicks, 13636.36, 0.1, 'Clicks');
  approx(d.impressions ?? 0, 852272.73, 1, 'Impressions');
  approx(d.cpm ?? 0, 17.6, 0.01, 'CPM');
  approx(d.conversions, 354.55, 0.05, 'Conversions');
  approx(d.revenue, 30136.36, 0.05, 'Attributed revenue');
  approx(d.blendedRevenue, 35136.36, 0.05, 'Blended revenue');
  approx(d.grossProfit, 14867.86, 0.05, 'Gross profit');
  approx(d.netProfit, -132.14, 0.05, 'Net profit');
  approx(d.actualRoas, 2.009, 0.005, 'Actual ROAS');
  approx(d.actualCpa ?? 0, 42.31, 0.01, 'Actual CPA');
  approx(d.mer, 2.342, 0.005, 'MER');
  approx(d.poas, 0.991, 0.005, 'POAS');
  assert.equal(d.healthStatus, 'losing');
  assert.equal(d.leads, null);
  assert.equal(d.cpl, null);
  assert.equal(d.paybackMonths, null);
  assert.equal(d.ltvToCac, null);
});

test('SaaS B2B preset computes LTV, churn lifespan, CPL ceiling, payback, and LTV:CAC', () => {
  const res = calculateRoas(INDUSTRY_PRESETS['b2b-saas']);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const d = res.data;
  assert.equal(d.mode, 'saas');
  approx(d.avgLifespanMonths ?? 0, 100 / 3.5, 0.01, 'Avg lifespan months');
  approx(d.ltvRevenue ?? 0, 4285.71, 0.05, 'LTV revenue');
  approx(d.contributionMargin, 3428.57, 0.05, 'LTV gross profit');
  approx(d.contributionMarginRatio, 0.8, 0.0001, 'CM ratio');
  approx(d.breakEvenRoas, 1.25, 0.001, 'Break-even ROAS');
  approx(d.maxAllowableCpa, 3428.57, 0.05, 'Max CAC');
  approx(d.maxAllowableCpl ?? 0, 617.14, 0.05, 'Max CPL');
  approx(d.targetRoas ?? 0, 2.0, 0.005, 'Target ROAS');
  approx(d.targetCpa ?? 0, 2142.86, 0.05, 'Target CAC');
  approx(d.targetCpl ?? 0, 385.71, 0.05, 'Target CPL');

  // Funnel
  approx(d.leads ?? 0, 120.0, 0.01, 'Leads');
  approx(d.cpl ?? 0, 100.0, 0.01, 'CPL');
  approx(d.conversions, 21.6, 0.01, 'Closed customers');
  approx(d.actualCpa ?? 0, 555.56, 0.05, 'Actual CAC');
  approx(d.paybackMonths ?? 0, 4.63, 0.01, 'CAC payback months');
  approx(d.ltvToCac ?? 0, 6.17, 0.01, 'LTV:CAC');
  assert.equal(d.healthStatus, 'profitable');
});

test('Local Lead-Gen preset produces positive profitable metrics with realistic CPC', () => {
  const res = calculateRoas(INDUSTRY_PRESETS['local-leadgen']);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const d = res.data;
  approx(d.avgLifespanMonths ?? 0, 4.0, 0.001, 'Lifespan');
  approx(d.ltvRevenue ?? 0, 1800, 0.01, 'LTV revenue');
  approx(d.contributionMargin, 990, 0.01, 'LTV GP');
  approx(d.cpl ?? 0, 118.75, 0.01, 'Actual CPL');
  approx(d.maxAllowableCpl ?? 0, 277.2, 0.01, 'Max CPL');
  assert.equal(d.healthStatus, 'profitable');
});

test('All industry presets evaluate cleanly without NaN or Infinity', () => {
  for (const [id, preset] of Object.entries(INDUSTRY_PRESETS)) {
    const res = calculateRoas(preset);
    assert.equal(res.ok, true, `Preset ${id} should succeed`);
    if (!res.ok) continue;
    assert.ok(Number.isFinite(res.data.breakEvenRoas), `${id} breakEvenRoas finite`);
    assert.ok(Number.isFinite(res.data.netProfit), `${id} netProfit finite`);
    assert.ok(Number.isFinite(res.data.poas), `${id} poas finite`);
    assert.ok(Number.isFinite(res.data.mer), `${id} mer finite`);
    assert.equal(res.data.profitCurve.length, CURVE_STEPS);
    assert.equal(res.data.sensitivity.rows.length, 5);
    assert.equal(res.data.sensitivity.rows[0].length, 5);
  }
});

test('POAS equals exactly 1.00 when actual ROAS equals break-even ROAS', () => {
  const res = calculateRoas({
    ...DEFAULT_INPUT,
    cogs: 40,
    shipping: 0,
    packaging: 0,
    paymentPct: 0,
    paymentFixed: 0,
    refundRatePct: 0,
    aov: 100,
    cpc: 1,
    cvrPct: 1.6666666667, // revenue = 1.6666667 * 100 = 1.666667 * spend => CM = 60% => GP = 100% spend
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  approx(res.data.breakEvenRoas, 1 / 0.6, 0.0001);
  approx(res.data.poas, 1.0, 0.001);
  approx(res.data.netProfit, 0, 1.0);
});

test('Zero CTR omits impressions and CPM cleanly', () => {
  const res = calculateRoas({ ...DEFAULT_INPUT, ctrPct: 0 });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.data.impressions, null);
  assert.equal(res.data.cpm, null);
});

test('Unreachable target profit margin sets targetReachable to false without Infinity', () => {
  const res = calculateRoas({ ...DEFAULT_INPUT, targetMarginPct: 80 });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.data.targetReachable, false);
  assert.equal(res.data.targetRoas, null);
  assert.equal(res.data.targetCpa, null);
  assert.equal(res.data.targetCpl, null);
  // Even when profitable, unreachable target puts health in marginal
  const profitableRes = calculateRoas({
    ...INDUSTRY_PRESETS.skincare,
    targetMarginPct: 90,
  });
  assert.equal(profitableRes.ok, true);
  if (!profitableRes.ok) return;
  assert.equal(profitableRes.data.healthStatus, 'marginal');
});

test('Profit curve covers 0.5x to 6.0x with monotonic increasing net profit', () => {
  const curve = buildProfitCurve(10000, 0.5);
  assert.equal(curve.length, CURVE_STEPS);
  assert.equal(curve[0].roas, CURVE_ROAS_MIN);
  assert.equal(curve[curve.length - 1].roas, CURVE_ROAS_MAX);
  approx(curve[0].netProfit, -7500, 0.01); // 10k * (0.5 * 0.5 - 1)
  approx(curve[curve.length - 1].netProfit, 20000, 0.01); // 10k * (6 * 0.5 - 1)
  for (let i = 1; i < curve.length; i++) {
    assert.ok(curve[i].netProfit > curve[i - 1].netProfit);
  }
});

test('Sensitivity matrix marks exact center cell as current and lever comparison detects -20% CPC > +20% CVR', () => {
  const res = calculateRoas(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const center = res.data.sensitivity.rows[2][2];
  assert.equal(center.isCurrent, true);
  approx(center.netProfit, res.data.netProfit, 0.01);
  assert.equal(res.data.leverImpact.strongerLever, 'cpc');
  assert.ok(
    res.data.leverImpact.cpcDrop20ProfitDelta > res.data.leverImpact.cvrLift20ProfitDelta,
  );
});

test('Validation errors reject NaN, out-of-range fields, and non-positive contribution margin', () => {
  const cases: { patch: Partial<RoasInput>; expected: string }[] = [
    { patch: { aov: Number.NaN }, expected: 'invalidNumber' },
    { patch: { aov: 0 }, expected: 'aovRange' },
    { patch: { cogs: -1 }, expected: 'cogsRange' },
    { patch: { shipping: -5 }, expected: 'shippingRange' },
    { patch: { packaging: -1 }, expected: 'packagingRange' },
    { patch: { paymentPct: 35 }, expected: 'paymentPctRange' },
    { patch: { paymentFixed: 600 }, expected: 'paymentFixedRange' },
    { patch: { refundRatePct: 90 }, expected: 'refundRateRange' },
    { patch: { targetMarginPct: 99 }, expected: 'targetMarginRange' },
    { patch: { monthlyAdSpend: 0 }, expected: 'adSpendRange' },
    { patch: { organicRevenue: -10 }, expected: 'organicRevenueRange' },
    { patch: { cpc: 0 }, expected: 'cpcRange' },
    { patch: { cvrPct: 0.01 }, expected: 'cvrRange' },
    { patch: { ctrPct: 120 }, expected: 'ctrRange' },
    { patch: { cogs: 100 }, expected: 'nonPositiveMargin' },
    { patch: { mode: 'saas', mrr: 0 }, expected: 'mrrRange' },
    { patch: { mode: 'saas', grossMarginPct: 0 }, expected: 'grossMarginRange' },
    { patch: { mode: 'saas', monthlyChurnPct: 0 }, expected: 'monthlyChurnRange' },
    { patch: { mode: 'saas', closeRatePct: 0 }, expected: 'closeRateRange' },
  ];

  for (const { patch, expected } of cases) {
    const res = calculateRoas({ ...DEFAULT_INPUT, ...patch });
    assert.equal(res.ok, false, `Expected error for ${expected}`);
    if (!res.ok) {
      assert.equal(res.error, expected);
    }
  }
});

test('CSV export escapes quotes/commas and includes profit curve rows', () => {
  const res = calculateRoas(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const csv = buildReportCsv(res.data, {
    section: 'Section',
    metric: 'Metric, Detail',
    value: 'Value "USD"',
    unitEconomics: 'Unit Economics',
    funnel: 'Funnel',
    curve: 'Curve',
    mode: 'Mode',
    unitRevenue: 'AOV',
    variableCost: 'Variable Cost',
    contributionMargin: 'Contribution Margin',
    contributionMarginPct: 'CM %',
    breakEvenRoas: 'Break-even ROAS',
    maxAllowableCpa: 'Max CPA',
    targetRoas: 'Target ROAS',
    targetCpa: 'Target CPA',
    adSpend: 'Ad Spend',
    organicRevenue: 'Organic',
    clicks: 'Clicks',
    impressions: 'Impressions',
    cpm: 'CPM',
    leads: 'Leads',
    cpl: 'CPL',
    conversions: 'Orders',
    revenue: 'Revenue',
    blendedRevenue: 'Blended',
    grossProfit: 'Gross Profit',
    netProfit: 'Net Profit',
    actualRoas: 'Actual ROAS',
    actualCpa: 'Actual CPA',
    mer: 'MER',
    poas: 'POAS',
    roasMultiple: 'ROAS Multiple',
    projectedNetProfit: 'Projected Net Profit',
  });

  assert.ok(csv.includes('"Metric, Detail"'));
  assert.ok(csv.includes('"Value ""USD"""'));
  assert.ok(csv.includes('Break-even ROAS,2.03'));
  assert.ok(csv.includes('Curve,0.50,'));
  assert.ok(csv.includes('Curve,6.00,'));
});

test('Executive summary formats SaaS metrics cleanly', () => {
  const res = calculateRoas(INDUSTRY_PRESETS['b2b-saas']);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const summary = buildExecutiveSummary(
    res.data,
    {
      heading: 'Summary',
      modeValue: 'Mode: SaaS',
      contributionMargin: 'CM',
      breakEvenRoas: 'BE ROAS',
      maxCpa: 'Max CAC',
      targetRoas: 'Target ROAS',
      unreachable: 'N/A',
      adSpend: 'Spend',
      actualRoas: 'ROAS',
      actualCpa: 'CAC',
      mer: 'MER',
      poas: 'POAS',
      netProfit: 'Net Profit',
      statusLabel: 'Profitable',
      payback: 'Payback',
      ltvToCac: 'LTV:CAC',
    },
    {
      money: (n) => `$${n.toFixed(2)}`,
      ratio: (n) => `${n.toFixed(2)}x`,
      pct: (f) => `${Math.round(f * 100)}%`,
      months: (n) => `${n.toFixed(1)} mo`,
    },
  );

  assert.ok(summary.includes('BE ROAS: 1.25x'));
  assert.ok(summary.includes('Payback: 4.6 mo'));
  assert.ok(summary.includes('LTV:CAC: 6.17x'));
});
