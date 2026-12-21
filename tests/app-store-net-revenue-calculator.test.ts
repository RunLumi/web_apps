import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCsvReport,
  buildMarkdownSummary,
  calculateStoreRevenue,
  computeReverseTargetNet,
  computeUnitEconomics,
  DEFAULT_INPUT,
  PRESETS,
  sanitizeCsvCell,
  validateInput,
  type CalculatorInput,
} from '../src/apps/app-store-net-revenue-calculator/storeFees.ts';

function approx(actual: number, expected: number, eps = 0.01, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${msg ? `${msg}: ` : ''}expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test('default worked example matches exact published numbers', () => {
  const result = calculateStoreRevenue(DEFAULT_INPUT);
  const apple = result.stores.apple;
  const google = result.stores.google;
  const web = result.stores.web;

  // Gross, refunds, tax, net base
  approx(apple.annual.consumerGross, 1_200_000, 0.01);
  approx(apple.annual.refundsTotal, 36_000, 0.01);
  approx(apple.annual.taxesRemitted, 0, 0.01);
  approx(apple.annual.netProceedsBase, 1_164_000, 0.01);
  approx(apple.monthly.netProceedsBase, 97_000, 0.01);

  // Crossover month 11
  assert.equal(apple.crossoverMonth, 11);
  approx(apple.monthlySchedule[10].cumulativeBase, 1_067_000, 0.01);

  // Apple SBP fee split: $1M @ 15% + $98.4k @ 30% + $65.6k @ 15%
  approx(apple.tier1AnnualBase, 1_000_000, 0.01);
  approx(apple.tier2AnnualBase, 164_000, 0.01);
  approx(apple.annual.totalFees, 189_360, 0.01);
  approx(apple.annual.effectiveTakeRatePct, 16.268, 0.01);
  approx(apple.annual.netPayout, 974_640, 0.01);
  approx(apple.monthly.netPayout, 81_220, 0.01);

  // Apple Standard 30% comparison & SBP savings
  approx(result.appleStandardAnnualFee, 279_360, 0.01);
  approx(result.appleSbpAnnualSavings, 90_000, 0.01);

  // Google Play: all auto-renewable subscriptions 15% from Day 1
  assert.equal(google.crossoverMonth, null);
  approx(google.annual.totalFees, 174_600, 0.01);
  approx(google.annual.effectiveTakeRatePct, 15, 0.01);
  approx(google.annual.netPayout, 989_400, 0.01);
  approx(result.googleVsAppleAnnualDiff, 14_760, 0.01);

  // Direct Web Stripe 2.9% + $0.30 on gross charges
  approx(web.annual.totalFees, 70_800, 0.01);
  approx(web.annual.effectiveTakeRatePct, 6.0825, 0.01);
  approx(web.annual.netPayout, 1_093_200, 0.01);
  assert.equal(result.bestStore, 'web');

  // Reverse Target-Net Solver ($7.00 target, 0% tax)
  const apple30 = result.reversePrices.find((r) => r.labelKey === 'tierLabelApple30')!;
  const apple15 = result.reversePrices.find((r) => r.labelKey === 'tierLabelApple15')!;
  const webRow = result.reversePrices.find((r) => r.labelKey === 'tierLabelWeb')!;
  approx(apple30.listPriceNeeded, 10, 0.005);
  approx(apple15.listPriceNeeded, 8.2353, 0.005);
  approx(webRow.listPriceNeeded, 7.518, 0.005);
});

test('waterfall reconciles exactly for tax-inclusive EU VAT', () => {
  const unit = computeUnitEconomics(12.1, 'inclusive', 21);
  approx(unit.consumerPrice, 12.1, 0.0001);
  approx(unit.taxableBase, 10, 0.0001);
  approx(unit.taxPerUnit, 2.1, 0.0001);

  const input: CalculatorInput = {
    ...DEFAULT_INPUT,
    unitPrice: 12.1,
    monthlyUnits: 1_000,
    revenueStream: 'paid',
    programTier: 'sbp',
    taxPreset: 'eu',
    taxMode: 'inclusive',
    taxRatePct: 21,
    refundRatePct: 0,
  };
  const res = calculateStoreRevenue(input);
  const a = res.stores.apple.annual;
  approx(a.consumerGross, 145_200, 0.01);
  approx(a.taxesRemitted, 25_200, 0.01);
  approx(a.netProceedsBase, 120_000, 0.01);
  approx(a.commissionFee, 18_000, 0.01);
  approx(a.netPayout, 102_000, 0.01);
  approx(a.effectiveTakeRatePct, 15, 0.01);
  // Strict waterfall identity
  approx(a.consumerGross - a.refundsTotal - a.taxesRemitted - a.totalFees, a.netPayout, 0.001);
});

test('waterfall reconciles exactly for tax-exclusive sales with refunds', () => {
  const input: CalculatorInput = {
    ...DEFAULT_INPUT,
    unitPrice: 10,
    monthlyUnits: 1_000,
    revenueStream: 'iap',
    programTier: 'standard',
    taxPreset: 'custom',
    taxMode: 'exclusive',
    taxRatePct: 10,
    refundRatePct: 5,
  };
  const res = calculateStoreRevenue(input);
  for (const id of ['apple', 'google', 'web'] as const) {
    const p = res.stores[id].annual;
    approx(p.consumerGross - p.refundsTotal - p.taxesRemitted, p.netProceedsBase, 0.001, `${id} base`);
    approx(p.netProceedsBase - p.totalFees, p.netPayout, 0.001, `${id} payout`);
  }
});

test('paid app crosses $1M threshold equally on Apple and Google', () => {
  const input: CalculatorInput = {
    ...DEFAULT_INPUT,
    unitPrice: 10,
    monthlyUnits: 10_000, // $1.2M / yr
    revenueStream: 'paid',
    programTier: 'sbp',
    taxMode: 'exclusive',
    taxRatePct: 0,
    refundRatePct: 0,
  };
  const res = calculateStoreRevenue(input);
  // $1M * 15% + $200k * 30% = $210k -> 17.5%
  assert.equal(res.stores.apple.crossoverMonth, 11);
  assert.equal(res.stores.google.crossoverMonth, 11);
  approx(res.stores.apple.annual.totalFees, 210_000, 0.01);
  approx(res.stores.google.annual.totalFees, 210_000, 0.01);
  approx(res.stores.apple.annual.effectiveTakeRatePct, 17.5, 0.01);
  approx(res.stores.google.annual.effectiveTakeRatePct, 17.5, 0.01);
});

test('EU DMA alternative terms and Core Technology Fee apply above 1M installs', () => {
  const input: CalculatorInput = {
    ...DEFAULT_INPUT,
    unitPrice: 10,
    monthlyUnits: 1_000, // $120k/yr under SBP
    revenueStream: 'paid',
    programTier: 'sbp',
    taxMode: 'exclusive',
    taxRatePct: 0,
    refundRatePct: 0,
    enableEuTerms: true,
    euSharePct: 100,
    euAnnualFirstInstalls: 1_100_000, // 100k billable installs
    euCtfPerInstallUsd: 0.54,
    appleEuUseApplePayment: true, // 10% SBP + 3% payment = 13%
    googleEuAltBilling: true, // 15% - 4% + 2.9% = 13.9%
  };
  const res = calculateStoreRevenue(input);
  approx(res.stores.apple.annual.commissionFee, 120_000 * 0.13, 0.01);
  approx(res.stores.apple.annual.extraFee, 100_000 * 0.54, 0.01); // $54,000
  approx(res.stores.google.annual.commissionFee, 120_000 * 0.139, 0.01);
  approx(res.stores.google.annual.extraFee, 0, 0.01);
});

test('reverse target-net solver handles EU 21% tax-inclusive correctly', () => {
  const rows = computeReverseTargetNet({
    ...DEFAULT_INPUT,
    targetNetPerSale: 7,
    taxMode: 'inclusive',
    taxRatePct: 21,
    refundRatePct: 0,
  });
  const apple30 = rows.find((r) => r.labelKey === 'tierLabelApple30')!;
  const apple15 = rows.find((r) => r.labelKey === 'tierLabelApple15')!;
  approx(apple30.taxableBaseNeeded, 10, 0.005);
  approx(apple30.listPriceNeeded, 12.1, 0.005);
  approx(apple15.listPriceNeeded, (7 / 0.85) * 1.21, 0.005);
});

test('fee curve spans $0 to $2M and shows jump past $1M for paid SBP', () => {
  const input: CalculatorInput = {
    ...DEFAULT_INPUT,
    revenueStream: 'paid',
    programTier: 'sbp',
    refundRatePct: 0,
  };
  const res = calculateStoreRevenue(input);
  assert.equal(res.feeCurve[0].annualBaseUsd, 0);
  assert.equal(res.feeCurve[res.feeCurve.length - 1].annualBaseUsd, 2_000_000);
  const at1M = res.feeCurve.find((p) => p.annualBaseUsd === 1_000_000)!;
  const at2M = res.feeCurve.find((p) => p.annualBaseUsd === 2_000_000)!;
  approx(at1M.appleRatePct, 15, 0.01);
  approx(at2M.appleRatePct, 22.5, 0.01);
});

test('all presets validate cleanly', () => {
  for (const preset of Object.values(PRESETS)) {
    const merged: CalculatorInput = { ...DEFAULT_INPUT, ...preset };
    assert.deepEqual(validateInput(merged), []);
    const res = calculateStoreRevenue(merged);
    assert.ok(Number.isFinite(res.stores.apple.annual.netPayout));
    assert.ok(Number.isFinite(res.stores.google.annual.netPayout));
    assert.ok(Number.isFinite(res.stores.web.annual.netPayout));
  }
});

test('validation flags out-of-bounds and NaN inputs', () => {
  const invalid: CalculatorInput = {
    ...DEFAULT_INPUT,
    unitPrice: 0,
    monthlyUnits: -5,
    taxRatePct: 55,
    refundRatePct: 35,
    year2SharePct: 120,
    annualRenewalRetentionPct: -1,
    webFeePct: 40,
    webFixedFee: 99,
    targetNetPerSale: Number.NaN,
    euSharePct: 150,
    euAnnualFirstInstalls: -10,
    euCtfPerInstallUsd: 10,
  };
  const errs = validateInput(invalid);
  assert.equal(errs.length, 12);
});

test('CSV sanitization neutralizes formula injection and exports valid reports', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitizeCsvCell('+cmd'), "'+cmd");
  assert.equal(sanitizeCsvCell('-12.50'), "'-12.50");
  assert.equal(sanitizeCsvCell('@test'), "'@test");

  const res = calculateStoreRevenue(DEFAULT_INPUT);
  const csv = buildCsvReport(res, DEFAULT_INPUT, 'annual');
  assert.ok(csv.includes('Apple App Store'));
  assert.ok(csv.includes('974640.00'));
  assert.ok(csv.includes('Month 11'));

  const md = buildMarkdownSummary(res, DEFAULT_INPUT, 'annual');
  assert.ok(md.includes('Apple App Store'));
  assert.ok(md.includes('$974,640.00'));
  assert.ok(md.includes('$90,000.00'));
});
