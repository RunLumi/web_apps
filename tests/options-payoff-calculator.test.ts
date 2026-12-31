import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  buildChartGeometry,
  buildPayoffSummaryText,
  buildScenarioCsv,
  calculatePayoff,
  DEFAULT_PRESET_ID,
  getPreset,
  legPayoffAtPrice,
  LIMITS,
  PRESET_IDS,
  type PayoffInput,
} from '../src/apps/options-payoff-calculator/options.ts';

function presetInput(id: (typeof PRESET_IDS)[number]): PayoffInput {
  const p = getPreset(id);
  return {
    legs: p.legs,
    currentPrice: p.currentPrice,
    minPrice: p.minPrice,
    maxPrice: p.maxPrice,
    multiplier: p.multiplier,
  };
}

test('default Bull Call Spread matches exact worked example', () => {
  assert.equal(DEFAULT_PRESET_ID, 'bull-call-spread');
  const res = calculatePayoff(presetInput('bull-call-spread'));
  if (!res.ok) assert.fail(res.error);

  const d = res.data;
  assert.equal(d.hasStockLegs, false);
  assert.equal(d.netOptionCashFlow, -400);
  assert.equal(d.netEntryCashFlow, -400);
  assert.deepEqual(d.maxProfit, { unlimited: false, value: 600 });
  assert.deepEqual(d.maxLoss, { unlimited: false, value: -400 });
  assert.equal(d.riskRewardRatio, 1.5);
  assert.equal(d.currentPnl, -400);
  assert.deepEqual(d.breakevens, [{ kind: 'point', price: 104 }]);
  assert.deepEqual(d.breakevenPoints, [104]);

  // Verify exact scenario P/L checkpoints from worked example
  const at = (price: number) => d.scenarioRows.find((r) => r.price === price);
  assert.equal(at(80)?.pnl, -400);
  assert.equal(at(90)?.pnl, -400);
  assert.equal(at(100)?.pnl, -400);
  assert.equal(at(104)?.pnl, 0);
  assert.equal(at(110)?.pnl, 600);
  assert.equal(at(120)?.pnl, 600);

  // Deduplicated tags merge cleanly when Strike coincides with Current or +10%
  assert.ok(at(100)?.tags.includes('current'));
  assert.ok(at(100)?.tags.includes('strike'));
  assert.ok(at(104)?.tags.includes('breakeven'));
  assert.ok(at(110)?.tags.includes('plus10'));
  assert.ok(at(110)?.tags.includes('strike'));
  assert.equal(at(110)?.returnOnRiskPct, 150);
  assert.equal(at(80)?.returnOnRiskPct, -100);
});

test('all 11 strategy presets calculate exact analytical metrics', () => {
  // Long Call
  {
    const res = calculatePayoff(presetInput('long-call'));
    if (!res.ok) assert.fail(res.error);
    assert.deepEqual(res.data.maxProfit, { unlimited: true, value: null });
    assert.deepEqual(res.data.maxLoss, { unlimited: false, value: -500 });
    assert.deepEqual(res.data.breakevenPoints, [105]);
    assert.equal(res.data.riskRewardRatio, null);
    assert.equal(res.data.netOptionCashFlow, -500);
  }

  // Long Put (max profit capped at S = 0!)
  {
    const res = calculatePayoff(presetInput('long-put'));
    if (!res.ok) assert.fail(res.error);
    assert.deepEqual(res.data.maxProfit, { unlimited: false, value: 9500 });
    assert.deepEqual(res.data.maxLoss, { unlimited: false, value: -500 });
    assert.deepEqual(res.data.breakevenPoints, [95]);
    assert.equal(res.data.riskRewardRatio, 19);
  }

  // Short Call
  {
    const res = calculatePayoff(presetInput('short-call'));
    if (!res.ok) assert.fail(res.error);
    assert.deepEqual(res.data.maxProfit, { unlimited: false, value: 500 });
    assert.deepEqual(res.data.maxLoss, { unlimited: true, value: null });
    assert.deepEqual(res.data.breakevenPoints, [105]);
    assert.equal(res.data.netOptionCashFlow, 500);
  }

  // Short Put (max loss capped at S = 0!)
  {
    const res = calculatePayoff(presetInput('short-put'));
    if (!res.ok) assert.fail(res.error);
    assert.deepEqual(res.data.maxProfit, { unlimited: false, value: 500 });
    assert.deepEqual(res.data.maxLoss, { unlimited: false, value: -9500 });
    assert.deepEqual(res.data.breakevenPoints, [95]);
    assert.equal(res.data.netOptionCashFlow, 500);
  }

  // Covered Call
  {
    const res = calculatePayoff(presetInput('covered-call'));
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.hasStockLegs, true);
    assert.equal(res.data.netOptionCashFlow, 300);
    assert.equal(res.data.netEntryCashFlow, -9700);
    assert.deepEqual(res.data.maxProfit, { unlimited: false, value: 1300 });
    assert.deepEqual(res.data.maxLoss, { unlimited: false, value: -9700 });
    assert.deepEqual(res.data.breakevenPoints, [97]);
  }

  // Protective Put
  {
    const res = calculatePayoff(presetInput('protective-put'));
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.hasStockLegs, true);
    assert.equal(res.data.netOptionCashFlow, -250);
    assert.equal(res.data.netEntryCashFlow, -10250);
    assert.deepEqual(res.data.maxProfit, { unlimited: true, value: null });
    assert.deepEqual(res.data.maxLoss, { unlimited: false, value: -750 });
    assert.deepEqual(res.data.breakevenPoints, [102.5]);
  }

  // Bear Put Spread
  {
    const res = calculatePayoff(presetInput('bear-put-spread'));
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.netOptionCashFlow, -350);
    assert.deepEqual(res.data.maxProfit, { unlimited: false, value: 650 });
    assert.deepEqual(res.data.maxLoss, { unlimited: false, value: -350 });
    assert.deepEqual(res.data.breakevenPoints, [96.5]);
  }

  // Long Straddle
  {
    const res = calculatePayoff(presetInput('long-straddle'));
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.netOptionCashFlow, -950);
    assert.deepEqual(res.data.maxProfit, { unlimited: true, value: null });
    assert.deepEqual(res.data.maxLoss, { unlimited: false, value: -950 });
    assert.deepEqual(res.data.breakevenPoints, [90.5, 109.5]);
  }

  // Long Strangle
  {
    const res = calculatePayoff(presetInput('long-strangle'));
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.netOptionCashFlow, -500);
    assert.deepEqual(res.data.maxProfit, { unlimited: true, value: null });
    assert.deepEqual(res.data.maxLoss, { unlimited: false, value: -500 });
    assert.deepEqual(res.data.breakevenPoints, [90, 110]);
  }

  // Iron Condor
  {
    const res = calculatePayoff(presetInput('iron-condor'));
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.netOptionCashFlow, 240);
    assert.deepEqual(res.data.maxProfit, { unlimited: false, value: 240 });
    assert.deepEqual(res.data.maxLoss, { unlimited: false, value: -260 });
    assert.deepEqual(res.data.breakevenPoints, [87.6, 112.4]);
    assert.equal(res.data.evalPayoff(100), 240);
    assert.equal(res.data.evalPayoff(85), -260);
    assert.equal(res.data.evalPayoff(115), -260);
  }
});

test('handles flat zero breakeven segments and rays gracefully', () => {
  // Identical Long Call + Short Call cancels out identically to 0 everywhere
  const flatAll = calculatePayoff({
    legs: [
      { id: 'a', side: 'long', type: 'call', strike: 100, premium: 5, contracts: 1 },
      { id: 'b', side: 'short', type: 'call', strike: 100, premium: 5, contracts: 1 },
    ],
    currentPrice: 100,
    minPrice: 80,
    maxPrice: 120,
    multiplier: 100,
  });
  if (!flatAll.ok) assert.fail(flatAll.error);
  assert.deepEqual(flatAll.data.maxProfit, { unlimited: false, value: 0 });
  assert.deepEqual(flatAll.data.maxLoss, { unlimited: false, value: 0 });
  assert.deepEqual(flatAll.data.breakevens, [{ kind: 'range', start: 0, end: null }]);
  assert.equal(flatAll.data.breakevenPoints.length, 0);

  // Zero-cost Long Call (premium 0): flat zero on [0, 100], rising above 100
  const zeroCostCall = calculatePayoff({
    legs: [{ id: 'a', side: 'long', type: 'call', strike: 100, premium: 0, contracts: 1 }],
    currentPrice: 100,
    minPrice: 80,
    maxPrice: 120,
    multiplier: 100,
  });
  if (!zeroCostCall.ok) assert.fail(zeroCostCall.error);
  assert.deepEqual(zeroCostCall.data.breakevens, [{ kind: 'range', start: 0, end: 100 }]);
  assert.deepEqual(zeroCostCall.data.maxProfit, { unlimited: true, value: null });
  assert.deepEqual(zeroCostCall.data.maxLoss, { unlimited: false, value: 0 });

  // Verify chart geometry creates a breakeven band for the flat zero segment
  const geom = buildChartGeometry(zeroCostCall.data);
  assert.equal(geom.breakevenBands.length, 1);
  assert.ok(geom.breakevenBands[0].width > 0);
  assert.ok(geom.profitAreaPaths.length > 0);
  assert.equal(geom.lossAreaPaths.length, 0);
});

test('custom contract multiplier and multi-contract scaling work linearly', () => {
  const res = calculatePayoff({
    legs: [
      { id: '1', side: 'long', type: 'call', strike: 50000, premium: 1200, contracts: 3 },
      { id: '2', side: 'short', type: 'call', strike: 55000, premium: 400, contracts: 3 },
    ],
    currentPrice: 50000,
    minPrice: 45000,
    maxPrice: 60000,
    multiplier: 1,
  });
  if (!res.ok) assert.fail(res.error);
  // Net debit = 3 * 1 * 800 = 2400; width = 3 * 5000 = 15000; max profit = 12600
  assert.equal(res.data.netOptionCashFlow, -2400);
  assert.deepEqual(res.data.maxLoss, { unlimited: false, value: -2400 });
  assert.deepEqual(res.data.maxProfit, { unlimited: false, value: 12600 });
  assert.deepEqual(res.data.breakevenPoints, [50800]);
  assert.equal(
    legPayoffAtPrice(
      { id: '1', side: 'long', type: 'call', strike: 100, premium: 2, contracts: 2 },
      110,
      100,
    ),
    1600,
  );
});

test('put-call parity identity matches synthetic long stock', () => {
  // Long Call K=100 P=5 + Short Put K=100 P=5 has exact payoff of Long Stock @ 100
  const synthetic = calculatePayoff({
    legs: [
      { id: 'c', side: 'long', type: 'call', strike: 100, premium: 5, contracts: 1 },
      { id: 'p', side: 'short', type: 'put', strike: 100, premium: 5, contracts: 1 },
    ],
    currentPrice: 100,
    minPrice: 50,
    maxPrice: 150,
    multiplier: 100,
  });
  const stock = calculatePayoff({
    legs: [{ id: 's', side: 'long', type: 'stock', strike: 100, premium: 0, contracts: 1 }],
    currentPrice: 100,
    minPrice: 50,
    maxPrice: 150,
    multiplier: 100,
  });
  if (!synthetic.ok) assert.fail(synthetic.error);
  if (!stock.ok) assert.fail(stock.error);

  for (const price of [0, 50, 99.5, 100, 100.5, 125, 200]) {
    assert.equal(synthetic.data.evalPayoff(price), stock.data.evalPayoff(price));
  }
  assert.deepEqual(synthetic.data.breakevenPoints, [100]);
  assert.deepEqual(stock.data.breakevenPoints, [100]);
});

test('buildChartGeometry produces exact profit/loss polygons and markers', () => {
  const res = calculatePayoff(presetInput('iron-condor'));
  if (!res.ok) assert.fail(res.error);

  const geom = buildChartGeometry(res.data);
  assert.ok(geom.profitAreaPaths.length > 0);
  assert.ok(geom.lossAreaPaths.length > 0);
  assert.equal(geom.breakevenMarkers.length, 2);
  assert.ok(geom.currentPriceX !== null);
  assert.ok(geom.yMin < 0 && geom.yMax > 0);
  assert.ok(geom.zeroY > geom.padTop && geom.zeroY < geom.padTop + geom.plotH);

  // When currentPrice is outside [minPrice, maxPrice], currentPriceX is null
  const outOfRange = calculatePayoff({
    ...presetInput('long-call'),
    currentPrice: 200,
    minPrice: 80,
    maxPrice: 120,
  });
  if (!outOfRange.ok) assert.fail(outOfRange.error);
  assert.equal(buildChartGeometry(outOfRange.data).currentPriceX, null);
});

test('buildScenarioCsv escapes formula-like strings and preserves numeric rows', () => {
  const res = calculatePayoff(presetInput('bull-call-spread'));
  if (!res.ok) assert.fail(res.error);

  const csv = buildScenarioCsv(
    res.data.scenarioRows,
    {
      price: 'Price',
      changePct: 'Change (%)',
      pnl: 'P/L',
      returnOnRiskPct: 'RoR (%)',
      markers: 'Markers',
    },
    (tags) => (tags.includes('minus20') ? '-20%' : tags.join(', ')),
  );
  const lines = csv.split('\n');
  assert.equal(lines[0], 'Price,Change (%),P/L,RoR (%),Markers');
  assert.ok(lines.some((line) => line.startsWith('104.00,4.00,0.00,0.00,breakeven')));
  assert.ok(lines.some((line) => line.includes("'-20%")));
});

test('buildPayoffSummaryText includes key metrics and disclaimer', () => {
  const res = calculatePayoff(presetInput('bull-call-spread'));
  if (!res.ok) assert.fail(res.error);

  const text = buildPayoffSummaryText(
    res.data,
    {
      title: 'Options Summary',
      strategyLabel: 'Strategy',
      strategyName: 'Bull Call Spread',
      underlyingLabel: 'Underlying',
      multiplierLabel: 'Multiplier',
      legsHeading: 'Legs',
      sideLong: 'Long',
      sideShort: 'Short',
      typeCall: 'Call',
      typePut: 'Put',
      typeStock: 'Stock',
      strikeLabel: 'Strike',
      entryLabel: 'Entry',
      premiumLabel: 'Premium',
      netOptionLabel: 'Options net',
      netEntryLabel: 'Net entry',
      netDebitTag: 'Net debit',
      netCreditTag: 'Net credit',
      evenTag: 'Even',
      maxProfitLabel: 'Max profit',
      maxLossLabel: 'Max loss',
      unlimitedLabel: 'Unlimited',
      riskRewardLabel: 'Reward / Risk',
      breakevenLabel: 'Breakeven',
      breakevenNone: 'None',
      breakevenAndAbove: 'and above',
      currentPnlLabel: 'Current P/L',
      disclaimer: 'Not financial advice.',
    },
    (v) => v.toFixed(2),
    (v) => v.toFixed(2),
  );
  assert.ok(text.includes('Bull Call Spread'));
  assert.ok(text.includes('104.00'));
  assert.ok(text.includes('1.50 : 1'));
  assert.ok(text.includes('Not financial advice.'));
});

test('validation rejects invalid inputs with exact error codes and legIndex', () => {
  const base = presetInput('long-call');

  const noLegs = calculatePayoff({ ...base, legs: [] });
  if (noLegs.ok) assert.fail('Expected noLegs error');
  assert.equal(noLegs.error, 'noLegs');

  const tooMany = calculatePayoff({
    ...base,
    legs: Array.from({ length: LIMITS.maxLegs + 1 }, (_, i) => ({
      id: `l-${i}`,
      side: 'long',
      type: 'call',
      strike: 100 + i,
      premium: 1,
      contracts: 1,
    })),
  });
  if (tooMany.ok) assert.fail('Expected tooManyLegs error');
  assert.equal(tooMany.error, 'tooManyLegs');

  const badMultiplier = calculatePayoff({ ...base, multiplier: 0 });
  if (badMultiplier.ok) assert.fail('Expected multiplierRange error');
  assert.equal(badMultiplier.error, 'multiplierRange');

  const badCurrent = calculatePayoff({ ...base, currentPrice: 0 });
  if (badCurrent.ok) assert.fail('Expected currentPriceRange error');
  assert.equal(badCurrent.error, 'currentPriceRange');

  const badRange = calculatePayoff({ ...base, minPrice: 120, maxPrice: 100 });
  if (badRange.ok) assert.fail('Expected priceRangeInvalid error');
  assert.equal(badRange.error, 'priceRangeInvalid');

  const badNan = calculatePayoff({ ...base, currentPrice: Number.NaN });
  if (badNan.ok) assert.fail('Expected invalidNumber error');
  assert.equal(badNan.error, 'invalidNumber');

  const badStrike = calculatePayoff({
    ...base,
    legs: [
      { id: '1', side: 'long', type: 'call', strike: 100, premium: 5, contracts: 1 },
      { id: '2', side: 'short', type: 'call', strike: 0, premium: 2, contracts: 1 },
    ],
  });
  if (badStrike.ok) assert.fail('Expected strikeRange error');
  assert.equal(badStrike.error, 'strikeRange');
  assert.equal(badStrike.legIndex, 1);

  const badPremium = calculatePayoff({
    ...base,
    legs: [{ id: '1', side: 'long', type: 'put', strike: 100, premium: -1, contracts: 1 }],
  });
  if (badPremium.ok) assert.fail('Expected premiumRange error');
  assert.equal(badPremium.error, 'premiumRange');
  assert.equal(badPremium.legIndex, 0);

  const badContracts = calculatePayoff({
    ...base,
    legs: [{ id: '1', side: 'long', type: 'call', strike: 100, premium: 5, contracts: 1.5 }],
  });
  if (badContracts.ok) assert.fail('Expected contractsRange error');
  assert.equal(badContracts.error, 'contractsRange');
  assert.equal(badContracts.legIndex, 0);
});

test('chart shades both sides of a breakeven that does not round exactly', () => {
  for (const [side, other] of [
    ['long', 'short'],
    ['short', 'long'],
  ] as const) {
    // Breakeven is 104.333..., so the rounded vertex sits 0.01 away from zero.
    const res = calculatePayoff({
      legs: [
        { id: 'a', side, type: 'call', strike: 100, premium: 5, contracts: 3 },
        { id: 'b', side: other, type: 'call', strike: 110, premium: 2, contracts: 1 },
      ],
      currentPrice: 100,
      minPrice: 70,
      maxPrice: 130,
      multiplier: 100,
    });
    if (!res.ok) assert.fail(res.error);

    const geom = buildChartGeometry(res.data);
    const above = side === 'long' ? geom.profitAreaPaths : geom.lossAreaPaths;
    const startX = Math.min(...above.map((d) => Number(d.slice(1, d.indexOf(',')))));
    assert.ok(
      Math.abs(startX - geom.breakevenMarkers[0].x) < 0.1,
      `${side}: shading starts at ${startX}`,
    );
  }
});

test('summary writes the reward/risk ratio with the caller number format', () => {
  const res = calculatePayoff(presetInput('bull-call-spread'));
  if (!res.ok) assert.fail(res.error);

  const comma = (v: number) => v.toFixed(2).replace('.', ',');
  const labels = { riskRewardLabel: 'R/R' } as Parameters<typeof buildPayoffSummaryText>[1];
  const text = buildPayoffSummaryText(res.data, labels, comma, comma);
  assert.ok(text.includes('R/R: 1,50 : 1'), text);
});

const csvTestLabels = {
  price: 'Price',
  changePct: 'Change (%)',
  pnl: 'P/L',
  returnOnRiskPct: 'RoR (%)',
  markers: 'Markers',
};

function bullCallRows() {
  const res = calculatePayoff(presetInput('bull-call-spread'));
  if (!res.ok) assert.fail(res.error);
  return res.data.scenarioRows;
}

test('buildScenarioCsv writes negative numbers without a formula apostrophe', () => {
  const csv = buildScenarioCsv(bullCallRows(), csvTestLabels, () => '=SUM(A1)');
  const losing = csv.split('\n').find((line) => line.startsWith('80.00,'));
  assert.equal(losing, "80.00,-20.00,-400.00,-100.00,'=SUM(A1)");
});

test('buildScenarioCsv follows a semicolon and decimal comma layout', () => {
  const csv = buildScenarioCsv(
    bullCallRows(),
    { ...csvTestLabels, markers: 'Markers; key' },
    () => '-20%',
    { delimiter: ';', decimal: ',' },
  );
  const lines = csv.split('\n');
  assert.equal(lines[0], 'Price;Change (%);P/L;RoR (%);"Markers; key"');
  assert.equal(
    lines.find((line) => line.startsWith('80,00;')),
    "80,00;-20,00;-400,00;-100,00;'-20%",
  );
});

test('summary writes a fractional multiplier with the caller number format', () => {
  const res = calculatePayoff({ ...presetInput('bull-call-spread'), multiplier: 2.5 });
  if (!res.ok) assert.fail(res.error);

  const comma = (v: number) => String(v).replace('.', ',');
  const labels = { multiplierLabel: 'M' } as Parameters<typeof buildPayoffSummaryText>[1];
  const text = buildPayoffSummaryText(res.data, labels, comma, comma, comma);
  assert.ok(text.includes('M: 2,5\n'), text);
});

test('en and vi metadata fit search limits and make no zero-data claim', () => {
  for (const id of ['en', 'vi']) {
    const url = new URL(`../src/apps/options-payoff-calculator/locales/${id}.json`, import.meta.url);
    const pack = JSON.parse(readFileSync(url, 'utf8')) as { title: string; description: string };
    assert.ok(pack.title.length <= 60, `${id} title: ${pack.title.length}`);
    assert.ok(pack.description.length <= 155, `${id} description: ${pack.description.length}`);
    assert.doesNotMatch(pack.description, /zero data|hoàn toàn riêng tư/);
  }
});
