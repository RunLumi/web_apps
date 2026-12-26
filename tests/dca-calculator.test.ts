import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  buildYearlyCsv,
  buildYearTicks,
  DEFAULT_INPUT,
  effectiveMonthlyRate,
  INITIAL_PRICE,
  relativeGapIsMeaningful,
  simulateDcaVsLumpSum,
  type DcaInput,
} from '../src/apps/dca-calculator/dca.ts';
import { csvLayoutFor } from '../src/lib/i18n/format.ts';

function approx(actual: number, expected: number, tolerance = 0.02, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    msg ?? `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

describe('dca-calculator logic', () => {
  it('computes equivalent monthly compounding rate accurately', () => {
    const monthly = effectiveMonthlyRate(8);
    const annual = Math.pow(1 + monthly, 12) - 1;
    approx(annual, 0.08, 1e-12);
    assert.equal(effectiveMonthlyRate(0), 0);
  });

  it('verifies default steady growth worked example (Lump Sum > DCA)', () => {
    const res = simulateDcaVsLumpSum(DEFAULT_INPUT);
    if (!res.ok) assert.fail(res.error);

    const { active, monthlySeries, yearlySchedule, horizonMonths, monthlyTranche } = res.data;
    assert.equal(horizonMonths, 120);
    assert.equal(monthlySeries.length, 121);
    assert.equal(yearlySchedule.length, 10);
    assert.equal(monthlyTranche, 1000);

    approx(active.lumpSumFinal, 25907.1, 0.01);
    approx(active.lumpSumGain, 13907.1, 0.01);
    approx(active.dcaFinal, 25348.23, 0.01);
    approx(active.dcaGain, 13348.23, 0.01);
    approx(active.dcaCashInterestEarned, 165.47, 0.01);
    approx(active.dcaAvgCost, 103.61, 0.02);
    approx(active.difference, 558.87, 0.02);
    assert.equal(active.winner, 'lumpSum');
    assert.equal(active.lumpSumMaxDrawdownPct, 0);
    assert.equal(active.dcaMaxDrawdownPct, 0);
    // All cash is deployed after the final DCA tranche
    assert.equal(yearlySchedule[yearlySchedule.length - 1].dcaCashValue, 0);
  });

  it('shows exact tie when return is 0% and cash APY is 0%', () => {
    const input: DcaInput = {
      ...DEFAULT_INPUT,
      annualReturnPct: 0,
      cashApyPct: 0,
      scenario: 'steady',
    };
    const res = simulateDcaVsLumpSum(input);
    if (!res.ok) assert.fail(res.error);

    approx(res.data.active.lumpSumFinal, 12000, 1e-9);
    approx(res.data.active.dcaFinal, 12000, 1e-9);
    approx(res.data.active.difference, 0, 1e-9);
    assert.equal(res.data.active.winner, 'tie');
  });

  it('shows exact tie in flat market with 0% cash APY, and DCA wins with positive cash APY', () => {
    const tieRes = simulateDcaVsLumpSum({
      ...DEFAULT_INPUT,
      cashApyPct: 0,
      scenario: 'flat',
    });
    if (!tieRes.ok) assert.fail(tieRes.error);
    assert.equal(tieRes.data.active.winner, 'tie');
    approx(tieRes.data.active.lumpSumFinal, 12000, 1e-9);
    approx(tieRes.data.active.dcaFinal, 12000, 1e-9);

    const apyRes = simulateDcaVsLumpSum({
      ...DEFAULT_INPUT,
      cashApyPct: 3,
      scenario: 'flat',
    });
    if (!apyRes.ok) assert.fail(apyRes.error);
    assert.equal(apyRes.data.active.winner, 'dca');
    approx(apyRes.data.active.dcaFinal, 12165.47, 0.01);
    approx(apyRes.data.active.dcaCashInterestEarned, 165.47, 0.01);
  });

  it('shows early-crash scenario favors DCA with lower average cost and lower drawdown', () => {
    const res = simulateDcaVsLumpSum({
      ...DEFAULT_INPUT,
      scenario: 'earlyCrash',
    });
    if (!res.ok) assert.fail(res.error);

    const { active, scenarios, yearlySchedule } = res.data;
    assert.equal(active.winner, 'dca');
    assert.ok(active.dcaAvgCost < INITIAL_PRICE, 'DCA avg cost should be below initial price 100');
    approx(active.dcaAvgCost, 87.18, 0.02);
    approx(active.lumpSumFinal, 25907.1, 0.01);
    approx(active.dcaFinal, 30124.86, 0.02);
    approx(active.difference, -4217.76, 0.02);
    approx(yearlySchedule[0].marketPrice, 75, 0.01);
    approx(active.lumpSumMaxDrawdownPct, 25, 0.05);
    assert.ok(active.dcaMaxDrawdownPct < active.lumpSumMaxDrawdownPct);
    approx(active.dcaMaxDrawdownPct, 12.81, 0.05);

    // Steady, earlyCrash, and lateCrash share the same ending market multiple -> identical Lump Sum final
    const steady = scenarios.find((s) => s.scenario === 'steady');
    const lateCrash = scenarios.find((s) => s.scenario === 'lateCrash');
    assert.ok(steady && lateCrash);
    approx(steady.lumpSumFinal, active.lumpSumFinal, 0.01);
    approx(lateCrash.lumpSumFinal, active.lumpSumFinal, 0.01);
    assert.equal(lateCrash.winner, 'lumpSum');
  });

  it('hides the relative gap once the losing strategy keeps under 1% of the capital', () => {
    const steady = simulateDcaVsLumpSum(DEFAULT_INPUT);
    if (!steady.ok) assert.fail(steady.error);
    assert.equal(relativeGapIsMeaningful(steady.data.active, DEFAULT_INPUT.totalCapital), true);

    const wiped = simulateDcaVsLumpSum({
      ...DEFAULT_INPUT,
      annualReturnPct: -90,
      horizonYears: 50,
      dcaMonths: 600,
      cashApyPct: 25,
    });
    if (!wiped.ok) assert.fail(wiped.error);
    assert.ok(
      Math.abs(wiped.data.active.differencePct) > 1e50,
      'the raw percentage explodes on an extreme path',
    );
    assert.equal(relativeGapIsMeaningful(wiped.data.active, DEFAULT_INPUT.totalCapital), false);

    const edge = { ...steady.data.active, lumpSumFinal: 120, dcaFinal: 500 };
    assert.equal(relativeGapIsMeaningful(edge, 12000), true);
    assert.equal(relativeGapIsMeaningful({ ...edge, lumpSumFinal: 119.99 }, 12000), false);
  });

  it('measures the winning margin against the losing strategy', () => {
    const steady = simulateDcaVsLumpSum(DEFAULT_INPUT);
    const crash = simulateDcaVsLumpSum({ ...DEFAULT_INPUT, scenario: 'earlyCrash' });
    if (!steady.ok) assert.fail(steady.error);
    if (!crash.ok) assert.fail(crash.error);
    approx(steady.data.active.differencePct, 2.2048, 0.001); // 558.87 / 25348.23
    approx(crash.data.active.differencePct, -16.2803, 0.001); // 4217.76 / 25907.10
  });

  it('keeps the final year label clear of the previous one', () => {
    assert.deepEqual(buildYearTicks(41), [0, 10, 20, 30, 41]);
    assert.deepEqual(buildYearTicks(21), [0, 5, 10, 15, 21]);
    assert.deepEqual(buildYearTicks(11), [0, 2, 4, 6, 8, 10, 11]);
    assert.deepEqual(buildYearTicks(1), [0, 1]);
    assert.deepEqual(buildYearTicks(50), [0, 10, 20, 30, 40, 50]);
  });

  it('verifies uninvested cash APY reduces DCA drag in rising markets', () => {
    const noApy = simulateDcaVsLumpSum({ ...DEFAULT_INPUT, cashApyPct: 0 });
    const withApy = simulateDcaVsLumpSum({ ...DEFAULT_INPUT, cashApyPct: 3 });
    if (!noApy.ok) assert.fail(noApy.error);
    if (!withApy.ok) assert.fail(withApy.error);

    assert.ok(withApy.data.active.dcaFinal > noApy.data.active.dcaFinal);
    assert.ok(withApy.data.active.difference < noApy.data.active.difference);
    approx(noApy.data.active.dcaFinal, 25015.32, 0.02);
    approx(noApy.data.active.difference, 891.78, 0.02);
    approx(withApy.data.active.dcaFinal - noApy.data.active.dcaFinal, 332.91, 0.02);
  });

  it('makes DCA identical to Lump Sum when dcaMonths === 1 across scenarios', () => {
    for (const scenario of ['steady', 'earlyCrash', 'lateCrash', 'flat'] as const) {
      const res = simulateDcaVsLumpSum({
        ...DEFAULT_INPUT,
        dcaMonths: 1,
        scenario,
      });
      if (!res.ok) assert.fail(res.error);
      approx(res.data.active.lumpSumFinal, res.data.active.dcaFinal, 1e-9);
      assert.equal(res.data.active.winner, 'tie');
      assert.equal(res.data.active.dcaCashInterestEarned, 0);
    }
  });

  it('handles negative expected annual returns cleanly', () => {
    const res = simulateDcaVsLumpSum({
      ...DEFAULT_INPUT,
      annualReturnPct: -10,
      cashApyPct: 2,
      scenario: 'steady',
    });
    if (!res.ok) assert.fail(res.error);
    assert.ok(res.data.active.lumpSumFinal < DEFAULT_INPUT.totalCapital);
    // In a steadily declining market, waiting in positive-yield cash beats investing day 1
    assert.equal(res.data.active.winner, 'dca');
  });

  it('rejects invalid inputs with structured error codes', () => {
    const cases: Array<[DcaInput, string]> = [
      [{ ...DEFAULT_INPUT, totalCapital: Number.NaN }, 'invalidNumber'],
      [{ ...DEFAULT_INPUT, totalCapital: 0 }, 'totalCapitalRange'],
      [{ ...DEFAULT_INPUT, totalCapital: -500 }, 'totalCapitalRange'],
      [{ ...DEFAULT_INPUT, totalCapital: 100_000_001 }, 'totalCapitalRange'],
      [{ ...DEFAULT_INPUT, horizonYears: 0 }, 'horizonYearsRange'],
      [{ ...DEFAULT_INPUT, horizonYears: 2.5 }, 'horizonYearsRange'],
      [{ ...DEFAULT_INPUT, horizonYears: 51 }, 'horizonYearsRange'],
      [{ ...DEFAULT_INPUT, dcaMonths: 0 }, 'dcaMonthsRange'],
      [{ ...DEFAULT_INPUT, dcaMonths: 1.5 }, 'dcaMonthsRange'],
      [{ ...DEFAULT_INPUT, dcaMonths: 121 }, 'dcaMonthsRange'],
      [{ ...DEFAULT_INPUT, annualReturnPct: -95 }, 'annualReturnRange'],
      [{ ...DEFAULT_INPUT, annualReturnPct: 55 }, 'annualReturnRange'],
      [{ ...DEFAULT_INPUT, cashApyPct: -1 }, 'cashApyRange'],
      [{ ...DEFAULT_INPUT, cashApyPct: 30 }, 'cashApyRange'],
      [{ ...DEFAULT_INPUT, scenario: 'boom' as DcaInput['scenario'] }, 'invalidScenario'],
    ];

    for (const [input, expectedError] of cases) {
      const res = simulateDcaVsLumpSum(input);
      if (res.ok) assert.fail(`Expected error ${expectedError} for ${JSON.stringify(input)}`);
      assert.equal(res.error, expectedError);
    }
  });

  it('handles 1-year horizon with earlyCrash without division by zero', () => {
    const res = simulateDcaVsLumpSum({
      ...DEFAULT_INPUT,
      horizonYears: 1,
      dcaMonths: 12,
      scenario: 'earlyCrash',
    });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.recoveryAnnualReturnPct, null);
    approx(res.data.active.lumpSumFinal, 9000, 0.01);
    assert.equal(res.data.active.winner, 'dca');
  });

  it('exports RFC-4180 escaped yearly CSV properly', () => {
    const res = simulateDcaVsLumpSum(DEFAULT_INPUT);
    if (!res.ok) assert.fail(res.error);

    const csv = buildYearlyCsv(res.data.yearlySchedule, {
      year: 'Year',
      marketPrice: 'Market, "Index"',
      lumpSumValue: 'Lump Sum',
      lumpSumGain: 'LS Gain',
      dcaTotalValue: 'DCA Total',
      dcaInvestedValue: 'DCA Invested',
      dcaCashValue: 'DCA Cash',
      dcaGain: 'DCA Gain',
      difference: 'Diff (LS - DCA)',
    });

    const lines = csv.split('\r\n');
    assert.equal(lines.length, 11); // header + 10 years
    assert.ok(lines[0].includes('"Market, ""Index"""'));
    assert.ok(lines[10].startsWith('10,215.89,25907.10,13907.10,25348.23,'));
    assert.ok(lines[10].endsWith(',0.00,13348.23,558.87'));
  });

  it('writes the yearly CSV with the locale delimiter and decimal separator', () => {
    const res = simulateDcaVsLumpSum(DEFAULT_INPUT);
    if (!res.ok) assert.fail(res.error);
    const headers = {
      year: 'Jahr; Stand',
      marketPrice: 'Index',
      lumpSumValue: 'a',
      lumpSumGain: 'b',
      dcaTotalValue: 'c',
      dcaInvestedValue: 'd',
      dcaCashValue: 'e',
      dcaGain: 'f',
      difference: 'g',
    };

    const de = buildYearlyCsv(res.data.yearlySchedule, headers, csvLayoutFor('de')).split('\r\n');
    assert.ok(de[0].startsWith('"Jahr; Stand";Index;a;'));
    assert.ok(de[10].startsWith('10;215,89;25907,10;13907,10;25348,23;'));

    const es = buildYearlyCsv(res.data.yearlySchedule, headers, csvLayoutFor('es-419'));
    assert.ok(es.split('\r\n')[10].startsWith('10,215.89,25907.10,'));

    const app = readFileSync(new URL('../src/apps/dca-calculator/App.tsx', import.meta.url), 'utf8');
    assert.ok(app.includes('csvLayoutFor(lang)'));
  });

  it('keeps every pack within the meta limits and prints no currency the page does not show', () => {
    const dir = new URL('../src/apps/dca-calculator/locales/', import.meta.url);
    for (const file of readdirSync(dir)) {
      const pack = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
      assert.ok(pack.title.length <= 60, `${file} title is ${pack.title.length}`);
      assert.ok(pack.description.length <= 155, `${file} description is ${pack.description.length}`);
      assert.doesNotMatch(JSON.stringify([pack.example, pack.faqs]), /[$€¥]/, file);
    }
  });
});
