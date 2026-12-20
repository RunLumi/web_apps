import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDilutionChartGeometry,
  buildOfferSummaryText,
  buildVestingChartGeometry,
  buildVestingCsv,
  computeVestedFraction,
  DEFAULT_INPUT,
  simulateEquity,
  type EquityInput,
  type FundingRoundInput,
} from '../src/apps/startup-equity-simulator/equity.ts';

const EPS = 1e-4;

function assertClose(actual: number, expected: number, tolerance = EPS, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${msg ? msg + ': ' : ''}expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test('default worked example matches exact grant, Seed, Series A, and $250M exit math', () => {
  const res = simulateEquity(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);
  const sim = res.data;

  // Initial grant
  assertClose(sim.initialOwnershipPct, 0.5, 1e-6, 'initial ownership %');
  assertClose(sim.totalExerciseCost, 25_000, 1e-2, 'exercise cost');
  assertClose(sim.currentPaperGrossValue, 60_000, 1e-2, 'current paper value');
  assertClose(sim.currentIntrinsicSpread, 35_000, 1e-2, 'current intrinsic spread');
  assertClose(sim.cliffShares, 12_500, 1e-2, 'cliff shares at M12');

  // Seed round: $3M on $15M pre-money ($18M post), 0% pool refresh
  const seed = sim.dilutionStages[1];
  assert.equal(seed.label, 'Seed');
  assertClose(seed.postMoneyValuation, 18_000_000, 1e-2);
  assertClose(seed.roundDilutionPct, 100 / 6, 1e-4, 'Seed dilution %');
  assertClose(seed.totalSharesAfter, 12_000_000, 1e-2, 'Seed shares after');
  assertClose(seed.sharePrice, 1.5, 1e-6, 'Seed share price');
  assertClose(seed.employeeOwnershipPct, 50_000 / 12_000_000 * 100, 1e-5, 'Seed ownership %');
  assertClose(seed.paperGrossValue, 75_000, 1e-2, 'Seed paper value');

  // Series A round: $15M on $60M pre-money ($75M post), 10% post-money pool refresh
  const seriesA = sim.dilutionStages[2];
  assert.equal(seriesA.label, 'Series A');
  assertClose(seriesA.postMoneyValuation, 75_000_000, 1e-2);
  assertClose(seriesA.investorOwnershipPct, 20, 1e-5, 'Series A investor %');
  assertClose(seriesA.roundDilutionPct, 30, 1e-5, 'Series A dilution %');
  assertClose(seriesA.sharePrice, 4.375, 1e-6, 'Series A effective share price');
  assertClose(seriesA.paperGrossValue, 218_750, 1e-2, 'Series A paper value');

  // Post-dilution summary
  const expectedFinalFrac = 0.005 * (5 / 6) * 0.7;
  assertClose(sim.finalOwnershipFraction, expectedFinalFrac, 1e-9);
  assertClose(sim.finalOwnershipPct, expectedFinalFrac * 100, 1e-5);
  assertClose(sim.cumulativeDilutionPct, (1 - (5 / 6) * 0.7) * 100, 1e-4);
  assertClose(sim.totalCapitalRaised, 18_000_000, 1e-2);
  assertClose(sim.liquidationPrefStack, 18_000_000, 1e-2);

  // Target $250M exit
  assert.equal(sim.targetScenario.exitValuation, 250_000_000);
  assert.equal(sim.targetScenario.clearsLiquidationPref, true);
  assertClose(sim.targetScenario.grossProceeds, 250_000_000 * expectedFinalFrac, 0.01);
  assertClose(sim.targetScenario.netPreTaxGain, 250_000_000 * expectedFinalFrac - 25_000, 0.01);
  assertClose(
    sim.targetScenario.annualizedNetGain,
    (250_000_000 * expectedFinalFrac - 25_000) / 4,
    0.01,
  );
  assertClose(sim.targetScenario.totalAnnualComp, 150_000 + 176_041.6667, 0.05);
  assertClose(sim.targetScenario.equityVsSalaryPct ?? 0, 117.3611, 0.05);
});

test('vesting schedules respect monthly, quarterly, and annual cadence with cliff jump', () => {
  // Monthly after 12-month cliff
  assert.equal(computeVestedFraction(0, 48, 12, 'monthly'), 0);
  assert.equal(computeVestedFraction(11, 48, 12, 'monthly'), 0);
  assertClose(computeVestedFraction(12, 48, 12, 'monthly'), 0.25, 1e-9);
  assertClose(computeVestedFraction(13, 48, 12, 'monthly'), 13 / 48, 1e-9);
  assert.equal(computeVestedFraction(48, 48, 12, 'monthly'), 1);

  // Quarterly after 12-month cliff
  assertClose(computeVestedFraction(12, 48, 12, 'quarterly'), 0.25, 1e-9);
  assertClose(computeVestedFraction(13, 48, 12, 'quarterly'), 0.25, 1e-9);
  assertClose(computeVestedFraction(14, 48, 12, 'quarterly'), 0.25, 1e-9);
  assertClose(computeVestedFraction(15, 48, 12, 'quarterly'), 15 / 48, 1e-9);
  assert.equal(computeVestedFraction(48, 48, 12, 'quarterly'), 1);

  // Annual schedule
  assert.equal(computeVestedFraction(11, 48, 12, 'annual'), 0);
  assertClose(computeVestedFraction(12, 48, 12, 'annual'), 0.25, 1e-9);
  assertClose(computeVestedFraction(23, 48, 12, 'annual'), 0.25, 1e-9);
  assertClose(computeVestedFraction(24, 48, 12, 'annual'), 0.5, 1e-9);
  assertClose(computeVestedFraction(36, 48, 12, 'annual'), 0.75, 1e-9);
  assert.equal(computeVestedFraction(48, 48, 12, 'annual'), 1);

  // Zero cliff
  assertClose(computeVestedFraction(1, 48, 0, 'monthly'), 1 / 48, 1e-9);
  assert.equal(computeVestedFraction(2, 48, 0, 'quarterly'), 0);
  assertClose(computeVestedFraction(3, 48, 0, 'quarterly'), 3 / 48, 1e-9);
});

test('zero funding rounds preserves ownership and handles custom target exit sorting', () => {
  const emptyRounds: readonly FundingRoundInput[] = [];
  const input: EquityInput = {
    ...DEFAULT_INPUT,
    rounds: emptyRounds,
    targetExitValuation: 75_000_000,
  };
  const res = simulateEquity(input);
  if (!res.ok) assert.fail(res.error);

  assertClose(res.data.finalOwnershipPct, res.data.initialOwnershipPct, 1e-9);
  assertClose(res.data.cumulativeDilutionPct, 0, 1e-9);
  assert.equal(res.data.dilutionStages.length, 2); // Grant + Exit
  assert.equal(res.data.exitScenarios.length, 6); // 5 standard + custom 75M
  const valuations: number[] = res.data.exitScenarios.map((r) => r.exitValuation);
  assert.deepEqual(valuations, [
    50_000_000,
    75_000_000,
    100_000_000,
    250_000_000,
    500_000_000,
    1_000_000_000,
  ]);
  assert.equal(res.data.targetScenario.exitValuation, 75_000_000);
  assert.equal(res.data.targetScenario.isTarget, true);
});

test('liquidation preference stack flags exits below preference', () => {
  const input: EquityInput = {
    ...DEFAULT_INPUT,
    liquidationPrefMultiple: 3, // 3 * $18M = $54M preference stack
  };
  const res = simulateEquity(input);
  if (!res.ok) assert.fail(res.error);

  assertClose(res.data.liquidationPrefStack, 54_000_000, 1e-2);
  const exit50 = res.data.exitScenarios.find((r) => r.exitValuation === 50_000_000);
  const exit100 = res.data.exitScenarios.find((r) => r.exitValuation === 100_000_000);
  assert.ok(exit50);
  assert.ok(exit100);
  assert.equal(exit50.clearsLiquidationPref, false);
  assert.equal(exit100.clearsLiquidationPref, true);
});

test('validation rejects out-of-bounds inputs and impossible funding rounds', () => {
  const cases: { name: string; input: EquityInput; error: string; roundIndex?: number }[] = [
    {
      name: 'zero granted shares',
      input: { ...DEFAULT_INPUT, grantedShares: 0 },
      error: 'invalidGrantedShares',
    },
    {
      name: 'grant exceeds total shares',
      input: { ...DEFAULT_INPUT, grantedShares: 20_000_000, totalCompanyShares: 10_000_000 },
      error: 'grantExceedsTotalShares',
    },
    {
      name: 'cliff exceeds vesting',
      input: { ...DEFAULT_INPUT, vestingMonths: 24, cliffMonths: 30 },
      error: 'invalidCliffMonths',
    },
    {
      name: 'fractional vesting months',
      input: { ...DEFAULT_INPUT, vestingMonths: 48.5 },
      error: 'invalidVestingMonths',
    },
    {
      name: 'negative strike price',
      input: { ...DEFAULT_INPUT, strikePrice: -1 },
      error: 'invalidStrikePrice',
    },
    {
      name: 'too many rounds',
      input: {
        ...DEFAULT_INPUT,
        rounds: [1, 2, 3, 4, 5, 6].map((n) => ({
          id: `r-${n}`,
          name: `R${n}`,
          preMoneyValuation: 10_000_000,
          amountRaised: 1_000_000,
          poolRefreshPct: 0,
        })),
      },
      error: 'tooManyRounds',
    },
    {
      name: 'round pool refresh exceeds limit',
      input: {
        ...DEFAULT_INPUT,
        rounds: [
          {
            id: 'r-1',
            name: 'Big Pool',
            preMoneyValuation: 10_000_000,
            amountRaised: 2_000_000,
            poolRefreshPct: 60,
          },
        ],
      },
      error: 'invalidRoundPoolPct',
      roundIndex: 0,
    },
    {
      name: 'investor + pool reaches 100%',
      input: {
        ...DEFAULT_INPUT,
        rounds: [
          {
            id: 'r-1',
            name: 'Extreme Round',
            preMoneyValuation: 1_000_000,
            amountRaised: 9_000_000,
            poolRefreshPct: 20,
          },
        ],
      },
      error: 'roundPoolExceedsEquity',
      roundIndex: 0,
    },
  ];

  for (const tc of cases) {
    const res = simulateEquity(tc.input);
    assert.equal(res.ok, false, tc.name);
    if (!res.ok) {
      assert.equal(res.error, tc.error, tc.name);
      if (tc.roundIndex !== undefined) {
        assert.equal(res.roundIndex, tc.roundIndex, tc.name);
      }
    }
  }
});

test('SVG chart geometry helpers produce valid non-NaN paths and markers', () => {
  const res = simulateEquity(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const vestGeo = buildVestingChartGeometry(res.data.vestingSchedulePoints);
  assert.ok(vestGeo.linePath.startsWith('M '));
  assert.ok(vestGeo.areaPath.endsWith('Z'));
  assert.ok(!vestGeo.linePath.includes('NaN'));
  assert.ok(vestGeo.cliffPoint !== null);
  assert.equal(vestGeo.cliffPoint?.month, 12);
  assertClose(vestGeo.cliffPoint?.vestedShares ?? 0, 12_500, 1e-2);
  assert.ok(vestGeo.xTicks.length >= 2);
  assert.equal(vestGeo.yTicks.length, 5);

  const dilGeo = buildDilutionChartGeometry(res.data.dilutionStages);
  assert.equal(dilGeo.bars.length, 4); // Grant, Seed, Series A, Exit
  for (const bar of dilGeo.bars) {
    assert.ok(Number.isFinite(bar.x));
    assert.ok(Number.isFinite(bar.y));
    assert.ok(bar.barHeight > 0);
  }
  assert.ok(dilGeo.bars[0].ownershipPct > dilGeo.bars[1].ownershipPct);
  assert.ok(dilGeo.bars[1].ownershipPct > dilGeo.bars[2].ownershipPct);
  assertClose(dilGeo.bars[2].ownershipPct, dilGeo.bars[3].ownershipPct, 1e-9);
});

test('CSV and offer summary exports include expected rows and escaped headers', () => {
  const res = simulateEquity(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const csv = buildVestingCsv(
    res.data.vestingSchedulePoints,
    {
      month: 'Month',
      vestedFractionPct: 'Vested %',
      vestedShares: 'Vested, Total',
      newlyVestedShares: 'Newly Vested',
      unvestedShares: 'Unvested',
      currentGrossValue: 'Gross Value',
      intrinsicSpread: 'Spread',
      isCliff: 'Cliff',
    },
    'Yes',
    'No',
  );
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 50); // header + months 0..48
  assert.ok(lines[0].includes('"Vested, Total"'));
  assert.ok(lines[13].startsWith('12,25.00,12500,12500,37500,'));
  assert.ok(lines[13].endsWith(',Yes'));

  const summary = buildOfferSummaryText(
    res.data,
    {
      title: 'Offer Summary',
      grantLabel: 'Grant',
      ownershipLabel: 'Ownership',
      exerciseCostLabel: 'Exercise',
      currentPriceLabel: 'Current Price',
      vestingLabel: 'Vesting',
      vestingMonthsUnit: 'months',
      cliffLabel: 'Cliff',
      roundsHeading: 'Rounds',
      noRoundsLabel: 'None',
      dilutionTag: 'Dilution',
      sharePriceTag: 'Price',
      targetExitHeading: 'Target Exit',
      grossProceedsLabel: 'Gross',
      netGainLabel: 'Net',
      annualizedLabel: 'Annualized',
      totalAnnualCompLabel: 'Total Comp',
      prefStackLabel: 'Pref Stack',
      disclaimer: 'Educational only',
    },
    (v) => `$${Math.round(v)}`,
    (v) => `$${v.toFixed(3)}`,
    (v) => String(Math.round(v)),
    (p) => `${p.toFixed(2)}%`,
  );
  assert.ok(summary.includes('Seed: 0.42%'));
  assert.ok(summary.includes('Series A: 0.29%'));
  assert.ok(summary.includes('$4.375'));
  assert.ok(summary.includes('Target Exit: $250000000'));
});
