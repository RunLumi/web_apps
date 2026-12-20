import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildComparisonChartGeometry,
  buildComparisonCsv,
  calculateRentVsBuy,
  computeMonthlyMortgagePI,
  DEFAULT_INPUT,
  findEquivalentBreakEvenRent,
  type RentVsBuyInput,
} from '../src/apps/rent-vs-buy-calculator/rentVsBuy.ts';

test('default worked example matches exact documented figures', () => {
  const result = calculateRentVsBuy(DEFAULT_INPUT);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  const d = result.data;
  assert.equal(d.downPayment, 90_000);
  assert.equal(d.loanAmount, 360_000);
  assert.equal(d.buyClosingCosts, 13_500);
  assert.equal(d.initialUpfrontCash, 103_500);
  assert.equal(Number(d.monthlyPI.toFixed(2)), 2275.44);
  assert.equal(Number(d.initialMonthlyBuyTotal.toFixed(2)), 3450.44);
  assert.equal(Number(d.initialMonthlyRentTotal.toFixed(2)), 2625.0);

  assert.equal(d.breakEvenMonth, 110);
  assert.ok(d.breakEvenYearExact !== null);
  assert.equal(Number(d.breakEvenYearExact.toFixed(2)), 9.13);
  assert.equal(d.horizonWinner, 'buy');

  assert.equal(Number(d.finalHomeValue.toFixed(2)), 634769.44);
  assert.equal(Number(d.finalLoanBalance.toFixed(2)), 305194.05);
  assert.equal(Number(d.finalSellClosingCosts.toFixed(2)), 38086.17);
  assert.equal(Number(d.finalBuyerNetProceeds.toFixed(2)), 291489.22);
  assert.equal(Number(d.buyerNetWorthAtHorizon.toFixed(2)), 291489.22);
  assert.equal(Number(d.renterNetWorthAtHorizon.toFixed(2)), 285075.56);
  assert.equal(Number(d.netAdvantageAtHorizon.toFixed(2)), 6413.66);
  assert.equal(d.equivalentBreakEvenRent, 2565.07);

  assert.equal(Number(d.unrecoverable.totalBuyGrossUnrecoverable.toFixed(2)), 427974.4);
  assert.equal(Number(d.unrecoverable.homeAppreciationGain.toFixed(2)), 184769.44);
  assert.equal(Number(d.unrecoverable.totalBuyNetUnrecoverable.toFixed(2)), 243204.96);
  assert.equal(Number(d.unrecoverable.totalRentUnrecoverable.toFixed(2)), 360673.03);
  assert.equal(Number(d.unrecoverable.rentOpportunityEarnings.toFixed(2)), 111054.42);
  assert.equal(d.yearlyRows.length, 10);
});

test('equivalent break-even rent produces near-zero net advantage at horizon', () => {
  const eq = findEquivalentBreakEvenRent(DEFAULT_INPUT);
  assert.equal(eq.beatsFreeRent, false);

  const atBreakEven = calculateRentVsBuy({
    ...DEFAULT_INPUT,
    monthlyRent: eq.rent,
  });
  assert.equal(atBreakEven.ok, true);
  if (!atBreakEven.ok) return;

  assert.ok(
    Math.abs(atBreakEven.data.netAdvantageAtHorizon) < 1.0,
    `Expected net advantage near 0, got ${atBreakEven.data.netAdvantageAtHorizon}`,
  );
});

test('renting wins over a very short horizon or low rent with no crossover', () => {
  const shortHorizon = calculateRentVsBuy({
    ...DEFAULT_INPUT,
    horizonYears: 3,
  });
  assert.equal(shortHorizon.ok, true);
  if (!shortHorizon.ok) return;

  assert.equal(shortHorizon.data.breakEvenMonth, null);
  assert.equal(shortHorizon.data.breakEvenYearExact, null);
  assert.equal(shortHorizon.data.horizonWinner, 'rent');
  assert.ok(shortHorizon.data.netAdvantageAtHorizon < 0);
});

test('0% mortgage rate pays straight-line principal with zero interest', () => {
  const pi = computeMonthlyMortgagePI(360_000, 0, 30);
  assert.equal(pi, 1_000);

  const zeroRate = calculateRentVsBuy({
    ...DEFAULT_INPUT,
    mortgageRatePct: 0,
    horizonYears: 10,
  });
  assert.equal(zeroRate.ok, true);
  if (!zeroRate.ok) return;

  assert.equal(zeroRate.data.unrecoverable.mortgageInterest, 0);
  assert.equal(Number(zeroRate.data.finalLoanBalance.toFixed(2)), 240_000);
});

test('100% down payment (all-cash buyer) has zero loan and zero interest', () => {
  const allCash = calculateRentVsBuy({
    ...DEFAULT_INPUT,
    downPaymentPct: 100,
    horizonYears: 5,
  });
  assert.equal(allCash.ok, true);
  if (!allCash.ok) return;

  assert.equal(allCash.data.loanAmount, 0);
  assert.equal(allCash.data.monthlyPI, 0);
  assert.equal(allCash.data.finalLoanBalance, 0);
  assert.equal(allCash.data.unrecoverable.mortgageInterest, 0);
  assert.ok(allCash.data.finalBuyerSidePortfolio > 0);
});

test('opportunity cost compounds upfront cash using exact effective annual return', () => {
  const isolated: RentVsBuyInput = {
    horizonYears: 10,
    homePrice: 400_000,
    downPaymentPct: 20,
    mortgageRatePct: 0,
    loanTermYears: 30,
    buyClosingCostPct: 3,
    sellClosingCostPct: 0,
    propertyTaxRatePct: 0,
    homeInsuranceAnnual: 0,
    maintenanceRatePct: 0,
    monthlyHoa: 0,
    homeAppreciationPct: 0,
    // Match buyer monthly outflow exactly: 320000 / 360 = 888.8888...
    monthlyRent: 320_000 / 360,
    rentGrowthPct: 0,
    rentersInsuranceMonthly: 0,
    investmentReturnPct: 6,
  };
  const res = calculateRentVsBuy(isolated);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const expectedRenterWealth = (80_000 + 12_000) * Math.pow(1.06, 10);
  assert.ok(
    Math.abs(res.data.renterNetWorthAtHorizon - expectedRenterWealth) < 0.05,
    `Expected ${expectedRenterWealth}, got ${res.data.renterNetWorthAtHorizon}`,
  );
});

test('selling closing costs strictly reduce buyer net proceeds and net worth', () => {
  const noSellFee = calculateRentVsBuy({ ...DEFAULT_INPUT, sellClosingCostPct: 0 });
  const withSellFee = calculateRentVsBuy({ ...DEFAULT_INPUT, sellClosingCostPct: 6 });
  assert.equal(noSellFee.ok, true);
  assert.equal(withSellFee.ok, true);
  if (!noSellFee.ok || !withSellFee.ok) return;

  const expectedFee = withSellFee.data.finalHomeValue * 0.06;
  assert.ok(Math.abs(withSellFee.data.finalSellClosingCosts - expectedFee) < 0.01);
  assert.ok(
    Math.abs(
      noSellFee.data.buyerNetWorthAtHorizon -
        withSellFee.data.buyerNetWorthAtHorizon -
        expectedFee,
    ) < 0.01,
  );
});

test('sensitivity matrix is ordered monotonically across rates and appreciations', () => {
  const res = calculateRentVsBuy(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const matrix = res.data.sensitivity;
  assert.equal(matrix.rates.length, 5);
  assert.equal(matrix.appreciations.length, 5);
  assert.equal(matrix.rows.length, 5);

  // Baseline cell must be marked exactly once.
  const baselines = matrix.rows.flat().filter((c) => c.isBaseline);
  assert.equal(baselines.length, 1);

  // Holding rate fixed, higher appreciation strictly improves buy advantage.
  for (let r = 0; r < matrix.rates.length; r++) {
    for (let c = 1; c < matrix.appreciations.length; c++) {
      assert.ok(matrix.rows[r]![c]!.netAdvantage > matrix.rows[r]![c - 1]!.netAdvantage);
    }
  }

  // Holding appreciation fixed, higher mortgage rate strictly lowers buy advantage.
  for (let c = 0; c < matrix.appreciations.length; c++) {
    for (let r = 1; r < matrix.rates.length; r++) {
      assert.ok(matrix.rows[r]![c]!.netAdvantage < matrix.rows[r - 1]![c]!.netAdvantage);
    }
  }
});

test('chart geometry builds valid SVG paths for wealth and cost views', () => {
  const res = calculateRentVsBuy(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const wealthGeo = buildComparisonChartGeometry(res.data, 'wealth');
  assert.ok(wealthGeo.primaryPath.startsWith('M '));
  assert.ok(wealthGeo.secondaryPath.startsWith('M '));
  assert.equal(wealthGeo.tertiaryPath, null);
  assert.ok(wealthGeo.breakEvenX !== null && wealthGeo.breakEvenY !== null);

  const costsGeo = buildComparisonChartGeometry(res.data, 'costs');
  assert.ok(costsGeo.primaryPath.startsWith('M '));
  assert.ok(costsGeo.secondaryPath.startsWith('M '));
  assert.ok(costsGeo.tertiaryPath !== null && costsGeo.tertiaryPath.startsWith('M '));
  assert.equal(costsGeo.breakEvenX, null);
});

test('CSV export neutralizes formula-leading headers and emits header plus N rows', () => {
  const res = calculateRentVsBuy(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const csv = buildComparisonCsv(res.data.yearlyRows, {
    year: '=Year',
    homeValue: 'Home, Value',
    remainingLoan: 'Loan',
    sellCosts: 'Sell',
    buyerNetProceeds: 'Proceeds',
    buyerSidePortfolio: 'BuyerInvest',
    buyerNetWorth: 'BuyerWealth',
    renterNetWorth: 'RenterWealth',
    buyAdvantage: 'Advantage',
    monthlyRent: 'RentMo',
    annualBuyOutflow: 'BuyYr',
    annualRentOutflow: 'RentYr',
    cumBuyGrossUnrecoverable: 'BuyGross',
    cumBuyNetUnrecoverable: 'BuyNet',
    cumRentUnrecoverable: 'RentCum',
  });

  const lines = csv.split('\r\n');
  assert.equal(lines.length, 11);
  assert.ok(lines[0]!.startsWith("'=Year,\"Home, Value\""));
});

test('validation rejects NaN, Infinity, non-integer terms, and out-of-range inputs', () => {
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, homePrice: Number.NaN }), {
    ok: false,
    error: 'invalidNumber',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, monthlyRent: Infinity }), {
    ok: false,
    error: 'invalidNumber',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, horizonYears: 0 }), {
    ok: false,
    error: 'horizonYearsRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, horizonYears: 10.5 }), {
    ok: false,
    error: 'horizonYearsRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, homePrice: 500 }), {
    ok: false,
    error: 'homePriceRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, downPaymentPct: 120 }), {
    ok: false,
    error: 'downPaymentRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, mortgageRatePct: -1 }), {
    ok: false,
    error: 'mortgageRateRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, loanTermYears: 15.5 }), {
    ok: false,
    error: 'loanTermYearsRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, buyClosingCostPct: 20 }), {
    ok: false,
    error: 'buyClosingCostRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, sellClosingCostPct: 20 }), {
    ok: false,
    error: 'sellClosingCostRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, propertyTaxRatePct: 12 }), {
    ok: false,
    error: 'propertyTaxRateRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, homeInsuranceAnnual: -50 }), {
    ok: false,
    error: 'homeInsuranceRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, maintenanceRatePct: 15 }), {
    ok: false,
    error: 'maintenanceRateRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, monthlyHoa: -1 }), {
    ok: false,
    error: 'monthlyHoaRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, homeAppreciationPct: 25 }), {
    ok: false,
    error: 'homeAppreciationRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, monthlyRent: 50 }), {
    ok: false,
    error: 'monthlyRentRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, rentGrowthPct: -10 }), {
    ok: false,
    error: 'rentGrowthRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, rentersInsuranceMonthly: -5 }), {
    ok: false,
    error: 'rentersInsuranceRange',
  });
  assert.deepEqual(calculateRentVsBuy({ ...DEFAULT_INPUT, investmentReturnPct: 30 }), {
    ok: false,
    error: 'investmentReturnRange',
  });
});
