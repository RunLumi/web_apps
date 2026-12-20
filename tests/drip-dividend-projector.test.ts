import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDripCsv,
  buildIncomeChartGeometry,
  buildPortfolioChartGeometry,
  DEFAULT_INPUT,
  LIMITS,
  simulateDrip,
  validateDripInput,
  type DripInput,
  type DripYearlyRow,
} from '../src/apps/drip-dividend-projector/drip.ts';

function withInput(overrides: Partial<DripInput>): DripInput {
  return { ...DEFAULT_INPUT, ...overrides };
}

test('default scenario produces consistent DRIP vs Cash projection', () => {
  const res = simulateDrip(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const d = res.data;
  assert.equal(d.yearlySchedule.length, 20);
  assert.equal(d.initialShares, 500);
  assert.equal(d.initialCostBasis, 50_000);
  assert.equal(d.initialAnnualDps, 4);
  assert.equal(d.initialAnnualGrossIncome, 2_000);
  assert.equal(d.totalContributions, 300 * 12 * 20);
  assert.equal(d.totalOutOfPocketBasis, 122_000);

  // DRIP must strictly beat Cash on shares, annual dividend income, and stock value
  assert.ok(d.extraDripShares > 0);
  assert.ok(d.drip.endingShares > d.cash.endingShares);
  assert.ok(d.drip.endingNetDividend > d.cash.endingNetDividend);
  assert.ok(d.drip.endingStockValue > d.cash.endingStockValue);
  assert.ok(d.drip.endingTotalWealth > d.cash.endingTotalWealth);
  assert.ok(d.bonusAnnualNetIncome > 0);
  assert.ok(d.bonusPortfolioValue > 0);
  assert.ok(d.drip.yieldOnCostPct > d.cash.yieldOnCostPct);
  assert.ok(d.drip.netYieldOnCostPct < d.drip.yieldOnCostPct);

  // Monthly income is exact 1/12 of annual net dividend
  assert.ok(Math.abs(d.drip.endingMonthlyIncome - d.drip.endingNetDividend / 12) < 1e-9);
  assert.ok(Math.abs(d.cash.endingMonthlyIncome - d.cash.endingNetDividend / 12) < 1e-9);

  // Active follows dripEnabled
  assert.equal(d.active.endingShares, d.drip.endingShares);

  // Target $1,000/mo should be hit? Let's verify consistency of hit year if non-null
  if (d.drip.targetHitYear !== null) {
    const hitRow = d.yearlySchedule[d.drip.targetHitYear - 1];
    assert.ok(hitRow.dripMonthlyIncome >= DEFAULT_INPUT.targetMonthlyIncome);
    if (d.drip.targetHitYear > 1) {
      const prevRow = d.yearlySchedule[d.drip.targetHitYear - 2];
      assert.ok(prevRow.dripMonthlyIncome < DEFAULT_INPUT.targetMonthlyIncome);
    }
  }
});

test('zero growth, zero tax, zero contributions annual payout verifies exact closed-form DRIP math', () => {
  // $10,000 at $100/sh = 100 sh, 4% yield ($4/sh/yr), 0% price growth, 0% div growth, 0% tax, annual payout
  // Year 1: gross = 100 * 4 = 400 -> buys 4 shares -> 104 shares
  // Year 2: gross = 104 * 4 = 416 -> buys 4.16 shares -> 108.16 shares
  // Year 3: gross = 108.16 * 4 = 432.64 -> buys 4.3264 shares -> 112.4864 shares
  const res = simulateDrip(
    withInput({
      entryMode: 'amount',
      initialInvestment: 10_000,
      sharePrice: 100,
      annualYieldPct: 4,
      dividendGrowthPct: 0,
      priceGrowthPct: 0,
      monthlyContribution: 0,
      payoutFrequency: 'annual',
      dividendTaxPct: 0,
      horizonYears: 3,
      targetMonthlyIncome: 0,
    }),
  );
  if (!res.ok) assert.fail(res.error);

  const y1 = res.data.yearlySchedule[0];
  const y2 = res.data.yearlySchedule[1];
  const y3 = res.data.yearlySchedule[2];

  assert.ok(Math.abs(y1.dripGrossDividend - 400) < 1e-9);
  assert.ok(Math.abs(y1.dripShares - 104) < 1e-9);
  assert.ok(Math.abs(y2.dripGrossDividend - 416) < 1e-9);
  assert.ok(Math.abs(y2.dripShares - 108.16) < 1e-9);
  assert.ok(Math.abs(y3.dripGrossDividend - 432.64) < 1e-9);
  assert.ok(Math.abs(y3.dripShares - 112.4864) < 1e-9);

  // Cash path stays at exactly 100 shares and $400/yr
  assert.ok(Math.abs(y3.cashShares - 100) < 1e-9);
  assert.ok(Math.abs(y3.cashNetDividend - 400) < 1e-9);
  assert.ok(Math.abs(res.data.cash.endingCashBalance - 1_200) < 1e-9);
  assert.ok(Math.abs(res.data.extraDripShares - 12.4864) < 1e-9);
  assert.ok(Math.abs(res.data.drip.endingTotalWealth - 11_248.64) < 1e-6);
  // Zero target disables crossover check
  assert.equal(res.data.drip.targetHitYear, null);
  assert.equal(res.data.cash.targetHitYear, null);
});

test('entryMode shares computes identical result to equivalent amount mode', () => {
  const byAmount = simulateDrip(
    withInput({ entryMode: 'amount', initialInvestment: 50_000, sharePrice: 100 }),
  );
  const byShares = simulateDrip(
    withInput({ entryMode: 'shares', startingShares: 500, sharePrice: 100 }),
  );
  if (!byAmount.ok) assert.fail(byAmount.error);
  if (!byShares.ok) assert.fail(byShares.error);

  assert.equal(byAmount.data.initialShares, byShares.data.initialShares);
  assert.equal(byAmount.data.initialCostBasis, byShares.data.initialCostBasis);
  assert.ok(
    Math.abs(byAmount.data.drip.endingTotalWealth - byShares.data.drip.endingTotalWealth) < 1e-9,
  );
  assert.ok(
    Math.abs(byAmount.data.drip.endingNetDividend - byShares.data.drip.endingNetDividend) < 1e-9,
  );
});

test('more frequent payouts compound slightly faster under DRIP with positive yield', () => {
  const annual = simulateDrip(withInput({ payoutFrequency: 'annual', monthlyContribution: 0 }));
  const quarterly = simulateDrip(withInput({ payoutFrequency: 'quarterly', monthlyContribution: 0 }));
  const monthly = simulateDrip(withInput({ payoutFrequency: 'monthly', monthlyContribution: 0 }));
  if (!annual.ok) assert.fail(annual.error);
  if (!quarterly.ok) assert.fail(quarterly.error);
  if (!monthly.ok) assert.fail(monthly.error);

  assert.ok(monthly.data.drip.endingShares > quarterly.data.drip.endingShares);
  assert.ok(quarterly.data.drip.endingShares > annual.data.drip.endingShares);
});

test('dividend tax withholding reduces reinvested shares and net income accurately', () => {
  const zeroTax = simulateDrip(withInput({ dividendTaxPct: 0, monthlyContribution: 0, horizonYears: 1, payoutFrequency: 'annual' }));
  const tax15 = simulateDrip(withInput({ dividendTaxPct: 15, monthlyContribution: 0, horizonYears: 1, payoutFrequency: 'annual' }));
  if (!zeroTax.ok) assert.fail(zeroTax.error);
  if (!tax15.ok) assert.fail(tax15.error);

  assert.ok(
    Math.abs(tax15.data.drip.endingNetDividend - zeroTax.data.drip.endingGrossDividend * 0.85) < 1e-9,
  );
  assert.ok(tax15.data.drip.endingShares < zeroTax.data.drip.endingShares);
  assert.ok(tax15.data.drip.cumulativeTaxWithheld > 0);
});

test('dripEnabled false sets active summary to cash path while keeping both comparisons', () => {
  const res = simulateDrip(withInput({ dripEnabled: false }));
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.active.endingShares, res.data.cash.endingShares);
  assert.equal(res.data.active.endingCashBalance, res.data.cash.endingCashBalance);
  assert.ok(res.data.drip.endingShares > res.data.cash.endingShares);
});

test('zero initial investment and zero contribution yields clean zeros without NaN', () => {
  const res = simulateDrip(
    withInput({
      entryMode: 'amount',
      initialInvestment: 0,
      monthlyContribution: 0,
      targetMonthlyIncome: 500,
    }),
  );
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.drip.endingTotalWealth, 0);
  assert.equal(res.data.drip.yieldOnCostPct, 0);
  assert.equal(res.data.drip.netYieldOnCostPct, 0);
  assert.equal(res.data.drip.targetHitYear, null);
  assert.equal(Number.isNaN(res.data.drip.initialBasisYieldOnCostPct), false);
});

test('zero dividend yield produces identical DRIP and Cash results', () => {
  const res = simulateDrip(withInput({ annualYieldPct: 0 }));
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.extraDripShares, 0);
  assert.equal(res.data.bonusAnnualNetIncome, 0);
  assert.equal(res.data.bonusPortfolioValue, 0);
  assert.equal(res.data.drip.endingNetDividend, 0);
});

test('negative price growth and negative dividend growth are supported within limits', () => {
  const res = simulateDrip(
    withInput({ priceGrowthPct: -5, dividendGrowthPct: -3, horizonYears: 5 }),
  );
  if (!res.ok) assert.fail(res.error);

  assert.ok(res.data.drip.endingSharePrice < DEFAULT_INPUT.sharePrice);
  assert.ok(res.data.drip.endingAnnualDps < res.data.initialAnnualDps);
  assert.ok(res.data.drip.endingShares > res.data.cash.endingShares);
});

test('validation rejects invalid enums, NaN, and out-of-range inputs', () => {
  const badCurrency = validateDripInput({ ...DEFAULT_INPUT, currency: 'JPY' as DripInput['currency'] });
  assert.equal(badCurrency.ok, false);
  if (!badCurrency.ok) assert.equal(badCurrency.error, 'invalidCurrency');

  const badMode = validateDripInput({ ...DEFAULT_INPUT, entryMode: 'lots' as DripInput['entryMode'] });
  assert.equal(badMode.ok, false);
  if (!badMode.ok) assert.equal(badMode.error, 'invalidEntryMode');

  const badFreq = validateDripInput({
    ...DEFAULT_INPUT,
    payoutFrequency: 'weekly' as DripInput['payoutFrequency'],
  });
  assert.equal(badFreq.ok, false);
  if (!badFreq.ok) assert.equal(badFreq.error, 'invalidPayoutFrequency');

  const nanPrice = validateDripInput(withInput({ sharePrice: Number.NaN }));
  assert.equal(nanPrice.ok, false);
  if (!nanPrice.ok) assert.equal(nanPrice.error, 'invalidNumber');

  const zeroPrice = validateDripInput(withInput({ sharePrice: 0 }));
  assert.equal(zeroPrice.ok, false);
  if (!zeroPrice.ok) assert.equal(zeroPrice.error, 'sharePriceRange');

  const negInvest = validateDripInput(withInput({ entryMode: 'amount', initialInvestment: -1 }));
  assert.equal(negInvest.ok, false);
  if (!negInvest.ok) assert.equal(negInvest.error, 'initialInvestmentRange');

  const badShares = validateDripInput(
    withInput({ entryMode: 'shares', startingShares: LIMITS.maxStartingShares + 1 }),
  );
  assert.equal(badShares.ok, false);
  if (!badShares.ok) assert.equal(badShares.error, 'startingSharesRange');

  const badYield = validateDripInput(withInput({ annualYieldPct: 35 }));
  assert.equal(badYield.ok, false);
  if (!badYield.ok) assert.equal(badYield.error, 'annualYieldRange');

  const badDivGrowth = validateDripInput(withInput({ dividendGrowthPct: -25 }));
  assert.equal(badDivGrowth.ok, false);
  if (!badDivGrowth.ok) assert.equal(badDivGrowth.error, 'dividendGrowthRange');

  const badPriceGrowth = validateDripInput(withInput({ priceGrowthPct: 40 }));
  assert.equal(badPriceGrowth.ok, false);
  if (!badPriceGrowth.ok) assert.equal(badPriceGrowth.error, 'priceGrowthRange');

  const badContrib = validateDripInput(withInput({ monthlyContribution: -50 }));
  assert.equal(badContrib.ok, false);
  if (!badContrib.ok) assert.equal(badContrib.error, 'monthlyContributionRange');

  const badTax = validateDripInput(withInput({ dividendTaxPct: 65 }));
  assert.equal(badTax.ok, false);
  if (!badTax.ok) assert.equal(badTax.error, 'dividendTaxRange');

  const badHorizonFloat = validateDripInput(withInput({ horizonYears: 10.5 }));
  assert.equal(badHorizonFloat.ok, false);
  if (!badHorizonFloat.ok) assert.equal(badHorizonFloat.error, 'horizonYearsRange');

  const badHorizonMax = validateDripInput(withInput({ horizonYears: 51 }));
  assert.equal(badHorizonMax.ok, false);
  if (!badHorizonMax.ok) assert.equal(badHorizonMax.error, 'horizonYearsRange');

  const badTarget = validateDripInput(withInput({ targetMonthlyIncome: -100 }));
  assert.equal(badTarget.ok, false);
  if (!badTarget.ok) assert.equal(badTarget.error, 'targetMonthlyIncomeRange');
});

test('chart geometry helpers generate finite non-empty coordinates and paths', () => {
  const res = simulateDrip(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const incomeGeo = buildIncomeChartGeometry(
    res.data.yearlySchedule,
    DEFAULT_INPUT.targetMonthlyIncome,
  );
  assert.equal(incomeGeo.bars.length, 20);
  assert.ok(incomeGeo.maxVal > 0);
  assert.ok(incomeGeo.yTicks.length === 5);
  assert.ok(incomeGeo.targetLineY !== null);
  for (const bar of incomeGeo.bars) {
    assert.ok(Number.isFinite(bar.x));
    assert.ok(Number.isFinite(bar.cashH) && bar.cashH >= 0);
    assert.ok(Number.isFinite(bar.bonusH) && bar.bonusH >= 0);
  }

  const portfolioGeo = buildPortfolioChartGeometry(
    res.data.yearlySchedule,
    res.data.initialCostBasis,
  );
  assert.equal(portfolioGeo.coords.length, 21); // year 0..20
  assert.ok(portfolioGeo.dripAreaPath.startsWith('M'));
  assert.ok(portfolioGeo.dripAreaPath.endsWith('Z'));
  assert.ok(portfolioGeo.dripLinePath.startsWith('M'));
  assert.ok(portfolioGeo.cashStockLinePath.startsWith('M'));
  assert.ok(portfolioGeo.cashTotalLinePath.startsWith('M'));
  assert.ok(portfolioGeo.basisLinePath.startsWith('M'));

  // Empty rows edge case
  const emptyRows: DripYearlyRow[] = [];
  const emptyIncome = buildIncomeChartGeometry(emptyRows, 0);
  assert.equal(emptyIncome.bars.length, 0);
  assert.equal(emptyIncome.targetLineY, null);
  const emptyPortfolio = buildPortfolioChartGeometry(emptyRows, 0);
  assert.equal(emptyPortfolio.coords.length, 1);
});

test('CSV export formats CRLF rows and escapes commas and quotes', () => {
  const res = simulateDrip(withInput({ horizonYears: 3 }));
  if (!res.ok) assert.fail(res.error);

  const csv = buildDripCsv(res.data.yearlySchedule, {
    year: 'Year',
    sharePrice: 'Price, "USD"',
    annualDps: 'DPS',
    outOfPocketBasis: 'Cost Basis',
    dripShares: 'DRIP Shares',
    extraDripShares: 'Extra Shares',
    dripNetDividend: 'DRIP Net Div',
    dripMonthlyIncome: 'DRIP Monthly',
    dripYieldOnCostPct: 'DRIP YoC %',
    dripPortfolioValue: 'DRIP Value',
    cashShares: 'Cash Shares',
    cashNetDividend: 'Cash Net Div',
    cashStockValue: 'Cash Stock',
    cashCumulativeDividends: 'Cash Cum Div',
    bonusPortfolioValue: 'DRIP Bonus Value',
    bonusNetDividend: 'DRIP Bonus Div',
  });

  const lines = csv.split('\r\n');
  assert.equal(lines.length, 4); // header + 3 years
  assert.ok(lines[0].includes('"Price, ""USD"""'));
  assert.ok(lines[3].startsWith('3,'));
});
