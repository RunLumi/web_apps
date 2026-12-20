import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildBasketItems,
  buildForwardCsv,
  buildHistoricalCsv,
  buildInflationChartGeometry,
  calculateForwardInflation,
  calculateHistoricalInflation,
  computeExactHalfLife,
  computeRule72HalfLife,
  CPI_MAX_YEAR,
  CPI_MIN_YEAR,
  CURRENCIES,
  getUsCpi,
  US_CPI_ANNUAL,
} from '../src/apps/inflation-purchasing-power-calculator/inflation.ts';

function near(actual: number, expected: number, tol = 0.02): void {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `Expected ${actual} to be within ${tol} of ${expected}`,
  );
}

describe('US CPI-U historical table coverage', () => {
  it('contains every integer year from 1913 through 2025 with valid positive numbers', () => {
    let count = 0;
    for (let yr = CPI_MIN_YEAR; yr <= CPI_MAX_YEAR; yr += 1) {
      const value = getUsCpi(yr);
      assert.ok(typeof value === 'number' && Number.isFinite(value) && value > 0, `Invalid CPI for ${yr}`);
      count += 1;
    }
    assert.equal(count, 113);
    assert.equal(Object.keys(US_CPI_ANNUAL).length, 113);
    assert.equal(getUsCpi(1912), null);
    assert.equal(getUsCpi(2026), null);
    assert.equal(getUsCpi(2000.5), null);
  });
});

describe('Historical US CPI lookup engine', () => {
  it('matches the worked example: $1,000 from 2000 to 2025', () => {
    const res = calculateHistoricalInflation({ amount: 1000, startYear: 2000, endYear: 2025 });
    if (!res.ok) assert.fail(res.error);

    const d = res.data;
    assert.equal(d.direction, 'forward');
    assert.equal(d.startCpi, 172.2);
    assert.equal(d.endCpi, 321.943);
    assert.equal(d.yearSpan, 25);
    near(d.equivalentAmount, 1869.59, 0.01);
    near(d.realValueRemaining, 534.88, 0.01);
    near(d.purchasingPowerPct, 53.49, 0.01);
    near(d.purchasingPowerLossPct, 46.51, 0.01);
    near(d.cumulativeInflationPct, 86.96, 0.01);
    near(d.annualizedRatePct, 2.53, 0.01);
    near(d.priceMultiplier, 1.87, 0.01);
    assert.ok(d.rule72HalfLifeYears !== null);
    near(d.rule72HalfLifeYears, 28.4, 0.1);
    assert.ok(d.exactHalfLifeYears !== null);
    near(d.exactHalfLifeYears, 27.7, 0.1);
    assert.equal(d.halfLifeYear, null);
    assert.equal(d.peakYear, 2022);
    assert.ok(d.peakYoYPct !== null);
    near(d.peakYoYPct, 8.0, 0.02);
    assert.equal(d.deflationYearsCount, 1);

    // Everyday basket in 2025 dollars
    assert.equal(d.basket.length, 3);
    near(d.basket[0].equivalentCost, 8.41, 0.01);
    near(d.basket[1].equivalentCost, 186.96, 0.01);
    near(d.basket[2].equivalentCost, 3739.18, 0.01);
    assert.equal(d.schedule.length, 26);
  });

  it('handles backward lookups (2025 to 2000) consistently', () => {
    const res = calculateHistoricalInflation({ amount: 1000, startYear: 2025, endYear: 2000 });
    if (!res.ok) assert.fail(res.error);

    const d = res.data;
    assert.equal(d.direction, 'backward');
    assert.equal(d.yearSpan, 25);
    near(d.equivalentAmount, 534.88, 0.01);
    near(d.realValueRemaining, 1869.59, 0.01);
    assert.ok(d.purchasingPowerPct > 100);
    assert.equal(d.peakYear, 2022);
    assert.equal(d.deflationYearsCount, 1);
    assert.equal(d.schedule[0].year, 2025);
    assert.equal(d.schedule[d.schedule.length - 1].year, 2000);
  });

  it('handles same-year lookup with 0% change', () => {
    const res = calculateHistoricalInflation({ amount: 500, startYear: 2015, endYear: 2015 });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.direction, 'same');
    assert.equal(res.data.yearSpan, 0);
    assert.equal(res.data.equivalentAmount, 500);
    assert.equal(res.data.realValueRemaining, 500);
    assert.equal(res.data.cumulativeInflationPct, 0);
    assert.equal(res.data.annualizedRatePct, 0);
    assert.equal(res.data.rule72HalfLifeYears, null);
    assert.equal(res.data.schedule.length, 1);
  });

  it('accurately captures historical Great Depression deflation (1929–1933)', () => {
    const res = calculateHistoricalInflation({ amount: 100, startYear: 1929, endYear: 1933 });
    if (!res.ok) assert.fail(res.error);

    assert.ok(res.data.cumulativeInflationPct < 0);
    assert.ok(res.data.equivalentAmount < 100);
    assert.ok(res.data.realValueRemaining > 100);
    assert.equal(res.data.deflationYearsCount, 4);
  });

  it('detects historical half-life milestone year over a long span (1970–2025)', () => {
    const res = calculateHistoricalInflation({ amount: 100, startYear: 1970, endYear: 2025 });
    if (!res.ok) assert.fail(res.error);

    assert.ok(res.data.halfLifeYear !== null);
    assert.ok(res.data.halfLifeYear >= 1978 && res.data.halfLifeYear <= 1982);
    const milestoneRow = res.data.schedule.find((r) => r.isHalfLifeMilestone);
    assert.ok(milestoneRow !== undefined);
    assert.ok(milestoneRow.purchasingPowerPct <= 50);
  });

  it('rejects out-of-range years and invalid amounts', () => {
    const r1 = calculateHistoricalInflation({ amount: 100, startYear: 1912, endYear: 2025 });
    assert.equal(r1.ok, false);
    if (!r1.ok) assert.equal(r1.error, 'err_yearRange');

    const r2 = calculateHistoricalInflation({ amount: 100, startYear: 2000, endYear: 2026 });
    assert.equal(r2.ok, false);
    if (!r2.ok) assert.equal(r2.error, 'err_yearRange');

    const r3 = calculateHistoricalInflation({ amount: 0, startYear: 2000, endYear: 2025 });
    assert.equal(r3.ok, false);
    if (!r3.ok) assert.equal(r3.error, 'err_amountRange');

    const r4 = calculateHistoricalInflation({ amount: Number.NaN, startYear: 2000, endYear: 2025 });
    assert.equal(r4.ok, false);
    if (!r4.ok) assert.equal(r4.error, 'err_invalidNumber');
  });
});

describe('Forward projection engine, Rule of 72, and real wages', () => {
  it('calculates exact forward compounding, half-life, and real wage loss', () => {
    const res = calculateForwardInflation({
      currency: 'USD',
      amount: 1000,
      annualRatePct: 3.5,
      horizonYears: 25,
      salaryRaisePct: 3.0,
    });
    if (!res.ok) assert.fail(res.error);

    const d = res.data;
    near(d.futureNominalNeeded, 2363.24, 0.01);
    near(d.realValueRemaining, 423.15, 0.01);
    near(d.purchasingPowerPct, 42.31, 0.01);
    near(d.cumulativeInflationPct, 136.32, 0.01);
    assert.ok(d.rule72HalfLifeYears !== null);
    near(d.rule72HalfLifeYears, 20.6, 0.1);
    assert.ok(d.exactHalfLifeYears !== null);
    near(d.exactHalfLifeYears, 20.1, 0.1);
    assert.equal(d.halfLifeHorizonYear, 21);

    near(d.nominalFutureSalary, 2093.78, 0.01);
    near(d.realFutureSalary, 885.98, 0.01);
    near(d.annualRealWageRatePct, -0.48, 0.01);
    near(d.cumulativeRealWageChangePct, -11.4, 0.01);
    assert.equal(d.wageStatus, 'loss');
    assert.equal(d.schedule.length, 26);
  });

  it('distinguishes real wage gain and flat pace accurately', () => {
    const gain = calculateForwardInflation({
      currency: 'EUR',
      amount: 50000,
      annualRatePct: 2.5,
      horizonYears: 10,
      salaryRaisePct: 5.0,
    });
    if (!gain.ok) assert.fail(gain.error);
    assert.equal(gain.data.wageStatus, 'gain');
    assert.ok(gain.data.realFutureSalary > 50000);

    const flat = calculateForwardInflation({
      currency: 'GBP',
      amount: 40000,
      annualRatePct: 3.0,
      horizonYears: 15,
      salaryRaisePct: 3.0,
    });
    if (!flat.ok) assert.fail(flat.error);
    assert.equal(flat.data.wageStatus, 'flat');
    near(flat.data.realFutureSalary, 40000, 0.01);
  });

  it('handles 0% inflation with null half-life', () => {
    const res = calculateForwardInflation({
      currency: 'JPY',
      amount: 100000,
      annualRatePct: 0,
      horizonYears: 20,
      salaryRaisePct: 0,
    });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.futureNominalNeeded, 100000);
    assert.equal(res.data.realValueRemaining, 100000);
    assert.equal(res.data.rule72HalfLifeYears, null);
    assert.equal(res.data.exactHalfLifeYears, null);
    assert.equal(res.data.halfLifeHorizonYear, null);
  });

  it('enforces bounded guards including negative custom rate (deflation guard)', () => {
    const negRate = calculateForwardInflation({
      currency: 'USD',
      amount: 1000,
      annualRatePct: -1.5,
      horizonYears: 10,
      salaryRaisePct: 0,
    });
    assert.equal(negRate.ok, false);
    if (!negRate.ok) assert.equal(negRate.error, 'err_inflationRateRange');

    const highRate = calculateForwardInflation({
      currency: 'USD',
      amount: 1000,
      annualRatePct: 26,
      horizonYears: 10,
      salaryRaisePct: 0,
    });
    assert.equal(highRate.ok, false);
    if (!highRate.ok) assert.equal(highRate.error, 'err_inflationRateRange');

    const badHorizon = calculateForwardInflation({
      currency: 'USD',
      amount: 1000,
      annualRatePct: 3,
      horizonYears: 61,
      salaryRaisePct: 0,
    });
    assert.equal(badHorizon.ok, false);
    if (!badHorizon.ok) assert.equal(badHorizon.error, 'err_horizonRange');

    const fracHorizon = calculateForwardInflation({
      currency: 'USD',
      amount: 1000,
      annualRatePct: 3,
      horizonYears: 10.5,
      salaryRaisePct: 0,
    });
    assert.equal(fracHorizon.ok, false);
    if (!fracHorizon.ok) assert.equal(fracHorizon.error, 'err_horizonRange');

    const badRaise = calculateForwardInflation({
      currency: 'VND',
      amount: 20000000,
      annualRatePct: 4,
      horizonYears: 10,
      salaryRaisePct: -25,
    });
    assert.equal(badRaise.ok, false);
    if (!badRaise.ok) assert.equal(badRaise.error, 'err_salaryRaiseRange');
  });

  it('computes Rule-of-72 and exact half-life helpers consistently', () => {
    assert.equal(computeRule72HalfLife(0), null);
    assert.equal(computeRule72HalfLife(-3), null);
    near(computeRule72HalfLife(6) ?? 0, 12, 0.001);
    near(computeExactHalfLife(6) ?? 0, 11.896, 0.01);
  });

  it('scales everyday basket items across all 5 supported currencies', () => {
    for (const code of CURRENCIES) {
      const items = buildBasketItems(code, 2);
      assert.equal(items.length, 3);
      for (const item of items) {
        near(item.equivalentCost, item.basePrice * 2, 0.001);
        near(item.realBuyingPower, item.basePrice / 2, 0.001);
      }
    }
  });
});

describe('SVG chart geometry and CSV export', () => {
  it('builds valid SVG path strings and milestone markers', () => {
    const res = calculateForwardInflation({
      currency: 'USD',
      amount: 1000,
      annualRatePct: 5,
      horizonYears: 20,
      salaryRaisePct: 3,
    });
    if (!res.ok) assert.fail(res.error);

    const geo = buildInflationChartGeometry(
      res.data.schedule.map((row) => ({
        label: row.yearOffset,
        nominalNeeded: row.nominalNeeded,
        realValue: row.realValue,
        isHalfLifeMilestone: row.isHalfLifeMilestone,
      })),
    );

    assert.equal(geo.coords.length, 21);
    assert.ok(geo.nominalLinePath.startsWith('M'));
    assert.ok(geo.realLinePath.startsWith('M'));
    assert.ok(geo.realAreaPath.endsWith('Z'));
    assert.ok(geo.halfLifeCoord !== null);
    assert.equal(geo.halfLifeCoord.label, 15);
    assert.ok(geo.yTicks.length >= 2);
    assert.ok(geo.xTicks.length >= 2);
  });

  it('exports valid historical and forward CSV with formula-safe headers', () => {
    const hist = calculateHistoricalInflation({ amount: 1000, startYear: 2020, endYear: 2025 });
    if (!hist.ok) assert.fail(hist.error);
    const histCsv = buildHistoricalCsv(hist.data.schedule, {
      year: 'Year',
      cpi: 'CPI-U',
      yoyInflationPct: 'YoY %',
      cumulativeInflationPct: 'Cumulative %',
      nominalNeeded: '=Nominal',
      realValue: 'Real',
      purchasingPowerPct: 'Power %',
    });
    const histLines = histCsv.split('\n');
    assert.equal(histLines.length, 7);
    assert.ok(histLines[0].includes("'=Nominal"));
    assert.ok(histLines[histLines.length - 1].startsWith('2025,321.943'));

    const fwd = calculateForwardInflation({
      currency: 'VND',
      amount: 20000000,
      annualRatePct: 4,
      horizonYears: 5,
      salaryRaisePct: 6,
    });
    if (!fwd.ok) assert.fail(fwd.error);
    const fwdCsv = buildForwardCsv(
      fwd.data.schedule,
      {
        year: 'Year',
        nominalNeeded: 'Nominal',
        realValue: 'Real',
        purchasingPowerPct: 'Power %',
        cumulativeInflationPct: 'Cum %',
        nominalSalary: 'Nom Sal',
        realSalary: 'Real Sal',
      },
      0,
    );
    const fwdLines = fwdCsv.split('\n');
    assert.equal(fwdLines.length, 7);
    assert.ok(fwdLines[1].startsWith('0,20000000,20000000,100.00,0.00,20000000,20000000'));
  });
});
