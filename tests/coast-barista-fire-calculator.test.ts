import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildProjectionCsv,
  buildSummaryText,
  calculateCoastBarista,
  coastTargetAtAge,
  computeRealReturn,
  CURRENCIES,
  DEFAULT_INPUT,
  isCurrencyCode,
  PRESETS,
  type CoastBaristaInput,
} from '../src/apps/coast-barista-fire-calculator/coastFire.ts';

const fmt = {
  money: (n: number) => `$${Math.round(n).toLocaleString('en-US')}`,
  percent: (f: number) => `${(f * 100).toFixed(2)}%`,
  decimal: (n: number, d = 1) => n.toFixed(d),
};

describe('coast-barista-fire-calculator pure logic', () => {
  it('matches exact default worked example numbers', () => {
    const res = calculateCoastBarista(DEFAULT_INPUT);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const d = res.data;
    assert.equal(d.realReturnWarning, false);
    assert.ok(Math.abs(d.realReturn - 0.043902439) < 1e-6);
    assert.equal(Math.round(d.fullFireNumber), 1_500_000);
    assert.equal(Math.round(d.coastFireToday), 363_341);
    assert.ok(Math.abs(d.coast.fundedPct * 100 - 33.0268) < 0.05);
    assert.equal(Math.round(d.coast.surplus), -243_341);
    assert.equal(d.coast.alreadyReached, false);
    assert.equal(d.coast.ageReached?.toFixed(1), '49.3');
    assert.equal(d.coast.yearsSavedVsTarget?.toFixed(1), '15.7');

    assert.equal(d.baristaTotalAnnualNeed, 60_000);
    assert.equal(d.baristaNetWithdrawal, 36_000);
    assert.equal(d.baristaIncomeCoversAll, false);
    assert.equal(Math.round(d.baristaFireNumber), 900_000);
    assert.equal(Math.round(d.baristaGapVsFull), 600_000);
    assert.equal(d.barista.ageReached?.toFixed(1), '51.8');

    assert.equal(d.fullFire.ageReached?.toFixed(1), '60.3');
    assert.equal(d.fullFire.yearsSavedVsTarget?.toFixed(1), '4.8');
    assert.equal(Math.round(d.projectedKeepSavingAtTarget), 1_948_997);
    assert.equal(Math.round(d.projectedCoastNowAtTarget), 495_403);
    assert.ok(d.trajectory.length === 34); // ages 32..65 inclusive
    assert.equal(d.trajectory[0]?.age, 32);
    assert.equal(d.trajectory[d.trajectory.length - 1]?.age, 65);
  });

  it('converges Coast-at-Target trajectory near Full FIRE target at retirement age', () => {
    const res = calculateCoastBarista(DEFAULT_INPUT);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const { projectedCoastAtTargetAge, fullFireNumber } = res.data;
    // Monthly discrete crossing can overshoot slightly by up to ~1 month of contribution + growth
    assert.ok(projectedCoastAtTargetAge >= fullFireNumber);
    assert.ok(projectedCoastAtTargetAge <= fullFireNumber * 1.03);
  });

  it('computes Fisher real return and coast target accurately', () => {
    assert.ok(Math.abs(computeRealReturn(7, 2.5) - ((1.07 / 1.025) - 1)) < 1e-12);
    assert.equal(computeRealReturn(3, 3), 0);
    assert.ok(computeRealReturn(2, 4) < 0);

    assert.equal(coastTargetAtAge(1_000_000, 0.05, 65, 65), 1_000_000);
    const needed = coastTargetAtAge(1_000_000, 0.05, 45, 65);
    assert.ok(Math.abs(needed - 1_000_000 / Math.pow(1.05, 20)) < 1e-6);
  });

  it('validates all 4 presets and identifies Already Coasting 40', () => {
    assert.equal(PRESETS.length, 4);
    for (const preset of PRESETS) {
      const res = calculateCoastBarista(preset.input);
      assert.equal(res.ok, true, `Preset ${preset.id} should be valid`);
      if (!res.ok) continue;
      assert.ok(res.data.fullFireNumber > 0);
      assert.ok(res.data.trajectory.length >= 2);
      if (preset.id === 'coasting40') {
        assert.equal(res.data.coast.alreadyReached, true);
        assert.ok(res.data.coast.surplus > 0);
        assert.ok(res.data.projectedCoastNowAtTarget >= res.data.fullFireNumber);
      }
      if (preset.id === 'starter26') {
        assert.equal(res.data.coast.alreadyReached, false);
        assert.ok(res.data.baristaFireNumber < res.data.fullFireNumber);
      }
    }
  });

  it('handles part-time income fully covering Barista spending + bridge cost', () => {
    const input: CoastBaristaInput = {
      ...DEFAULT_INPUT,
      baristaAnnualSpending: 40_000,
      healthInsuranceBridge: 10_000,
      baristaAnnualIncome: 55_000,
    };
    const res = calculateCoastBarista(input);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.data.baristaTotalAnnualNeed, 50_000);
    assert.equal(res.data.baristaNetWithdrawal, 0);
    assert.equal(res.data.baristaIncomeCoversAll, true);
    assert.equal(res.data.baristaFireNumber, 0);
    assert.equal(res.data.barista.alreadyReached, true);
    assert.equal(res.data.baristaGapVsFull, res.data.fullFireNumber);
  });

  it('handles already Full FIRE state', () => {
    const input: CoastBaristaInput = {
      ...DEFAULT_INPUT,
      currentPortfolio: 2_000_000,
    };
    const res = calculateCoastBarista(input);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.data.fullFire.alreadyReached, true);
    assert.equal(res.data.coast.alreadyReached, true);
    assert.equal(res.data.barista.alreadyReached, true);
    assert.equal(res.data.fullFire.ageReached, input.currentAge);
    assert.equal(res.data.trajectory[0]?.status, 'full');
  });

  it('flags warning when nominal return does not beat inflation', () => {
    const input: CoastBaristaInput = {
      ...DEFAULT_INPUT,
      nominalReturnPct: 2.5,
      inflationPct: 2.5,
    };
    const res = calculateCoastBarista(input);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.data.realReturnWarning, true);
    assert.equal(res.data.realReturn, 0);
    assert.equal(Math.round(res.data.coastFireToday), Math.round(res.data.fullFireNumber));

    const neg = calculateCoastBarista({ ...input, nominalReturnPct: 2.0, inflationPct: 4.0 });
    assert.equal(neg.ok, true);
    if (neg.ok) {
      assert.equal(neg.data.realReturnWarning, true);
      assert.ok(neg.data.realReturn < 0);
    }
  });

  it('handles unreachable Coast FIRE with zero contributions and shortfall', () => {
    const input: CoastBaristaInput = {
      ...DEFAULT_INPUT,
      annualContribution: 0,
    };
    const res = calculateCoastBarista(input);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.data.coast.alreadyReached, false);
    assert.equal(res.data.coast.ageReached, null);
    assert.equal(res.data.coast.yearsSavedVsTarget, null);
    assert.equal(res.data.fullFire.reachedBeforeTarget, false);
    assert.equal(res.data.fullFire.ageReached?.toFixed(1), '90.8');
    assert.ok(
      res.data.fullFire.yearsSavedVsTarget !== null &&
        res.data.fullFire.yearsSavedVsTarget < 0,
    );
  });

  it('validates supported currencies cleanly', () => {
    assert.equal(CURRENCIES.length, 7);
    for (const code of ['USD', 'EUR', 'GBP', 'VND', 'CAD', 'AUD', 'SGD']) {
      assert.equal(isCurrencyCode(code), true);
    }
    assert.equal(isCurrencyCode('JPY'), false);
    assert.equal(isCurrencyCode('INVALID'), false);
  });

  it('rejects out-of-range and non-finite inputs', () => {
    const cases: Array<[Partial<CoastBaristaInput>, string]> = [
      [{ currentAge: Number.NaN }, 'invalidNumber'],
      [{ currentAge: 17 }, 'invalidCurrentAge'],
      [{ currentAge: 91 }, 'invalidCurrentAge'],
      [{ currentAge: 40, targetRetirementAge: 40 }, 'invalidTargetAge'],
      [{ targetRetirementAge: 101 }, 'invalidTargetAge'],
      [{ currentPortfolio: -1 }, 'invalidPortfolio'],
      [{ annualSpending: 0 }, 'invalidAnnualSpending'],
      [{ annualContribution: -500 }, 'invalidContribution'],
      [{ nominalReturnPct: -1 }, 'invalidNominalReturn'],
      [{ nominalReturnPct: 26 }, 'invalidNominalReturn'],
      [{ inflationPct: -1 }, 'invalidInflation'],
      [{ inflationPct: 16 }, 'invalidInflation'],
      [{ swrPct: 2.9 }, 'invalidSwr'],
      [{ swrPct: 4.6 }, 'invalidSwr'],
      [{ baristaAnnualIncome: -100 }, 'invalidBaristaIncome'],
      [{ healthInsuranceBridge: -100 }, 'invalidHealthBridge'],
      [{ baristaAnnualSpending: 0 }, 'invalidBaristaSpending'],
    ];

    for (const [override, expectedError] of cases) {
      const res = calculateCoastBarista({ ...DEFAULT_INPUT, ...override });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.equal(res.error, expectedError);
      }
    }
  });

  it('builds readable summary text and formula-safe CSV', () => {
    const res = calculateCoastBarista(DEFAULT_INPUT);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const summary = buildSummaryText(
      res.data,
      {
        title: 'Plan',
        realReturn: 'Real return',
        fullFire: 'Full FIRE',
        coastToday: 'Coast today',
        funded: 'funded',
        surplus: 'surplus',
        shortfall: 'shortfall',
        coastAge: 'Coast age',
        baristaFire: 'Barista FIRE',
        baristaSavings: 'less than Full',
        fullFireAge: 'Full age',
        yearsSaved: 'Years saved',
        alreadyReached: 'Reached',
        unreachable: 'Unreached',
        yearsUnit: 'yrs',
        ageUnit: 'age',
        disclaimer: 'Educational only',
      },
      fmt,
    );

    assert.ok(summary.includes('$1,500,000'));
    assert.ok(summary.includes('$363,341'));
    assert.ok(summary.includes('$900,000'));
    assert.ok(summary.includes('49.3'));

    const csv = buildProjectionCsv(res.data, {
      year: '=Year',
      age: 'Age',
      keepSaving: 'Keep',
      stopSavingNow: 'Stop',
      coastAtTarget: 'CoastPath',
      coastThreshold: 'CoastTarget',
      fullTarget: 'Full',
      baristaTarget: 'Barista',
      status: 'Status',
      statusFull: 'Full FIRE',
      statusCoast: 'Coast FIRE',
      statusBarista: 'Barista FIRE',
      statusAccumulating: 'Accumulating',
    });

    const lines = csv.split('\n');
    assert.equal(lines.length, res.data.trajectory.length + 1);
    assert.ok(lines[0]?.startsWith("'=Year,")); // formula injection neutralized
    assert.ok(lines[lines.length - 1]?.includes('Full FIRE'));
  });
});
