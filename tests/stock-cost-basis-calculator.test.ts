import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildPositionCsv,
  buildTargetCurve,
  calculatePosition,
  DEFAULT_PRESET,
  LIMITS,
  PRESETS,
  simulateSale,
  solveTargetAverage,
  type CsvHeaders,
} from '../src/apps/stock-cost-basis-calculator/basis.ts';

function assertClose(actual: number, expected: number, eps = 1e-6, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label ? label + ': ' : ''}expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

const SAMPLE_CSV_HEADERS: CsvHeaders = {
  date: 'Date',
  type: 'Type',
  typeRegular: 'Buy',
  typeDrip: 'DRIP',
  shares: 'Shares',
  price: 'Price',
  fee: 'Fee',
  totalCost: 'Total cost',
  runningAvg: 'Running avg',
  unrealizedPL: 'Unrealized P/L',
  summarySection: 'Summary',
  ticker: 'Ticker',
  currency: 'Currency',
  totalShares: 'Total shares',
  totalInvested: 'Total invested',
  avgCostBasis: 'Weighted avg cost',
  currentPrice: 'Current price',
  marketValue: 'Market value',
  breakEvenMove: 'Move to break-even',
  taxSection: 'Partial Sale Simulation',
  method: 'Method',
  costBasisSold: 'Cost basis sold',
  netProceeds: 'Net proceeds',
  realizedGain: 'Realized P/L',
  remainingAvg: 'Remaining avg',
  fifo: 'FIFO',
  lifo: 'LIFO',
  avg: 'Average Cost',
};

describe('stock-cost-basis-calculator / calculatePosition', () => {
  it('computes the exact worked example for default tech-pullback preset', () => {
    const res = calculatePosition(DEFAULT_PRESET.position);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const d = res.data;
    assert.equal(d.ticker, 'NVDA');
    assert.equal(d.totalShares, 40);
    assertClose(d.totalFees, 4, 1e-9, 'totalFees');
    assertClose(d.totalInvested, 5704, 1e-9, 'totalInvested');
    assertClose(d.avgCostBasis, 142.6, 1e-9, 'avgCostBasis');
    assertClose(d.currentMarketValue, 4000, 1e-9, 'currentMarketValue');
    assertClose(d.unrealizedPL, -1704, 1e-9, 'unrealizedPL');
    assertClose(d.unrealizedPLPct, -1704 / 5704, 1e-9, 'unrealizedPLPct');
    assertClose(d.breakEvenPrice, 142.6, 1e-9, 'breakEvenPrice');
    assertClose(d.moveToBreakEvenPct, 0.426, 1e-9, 'moveToBreakEvenPct');

    // Verify running weighted average across the 3 lots
    assertClose(d.lots[0].runningAvgCost, 180.1, 1e-9, 'lot 1 running avg');
    assertClose(d.lots[1].runningAvgCost, (1801 + 1501) / 20, 1e-9, 'lot 2 running avg');
    assertClose(d.lots[2].runningAvgCost, 142.6, 1e-9, 'lot 3 running avg');
  });

  it('demonstrates the -50% drawdown requires +100% recovery asymmetry', () => {
    const res = calculatePosition({
      ticker: 'TEST',
      currency: 'USD',
      currentPrice: 50,
      includeDripInBasis: true,
      lots: [{ id: 'a', date: '2024-01-01', shares: 10, price: 100, fee: 0, isDrip: false }],
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assertClose(res.data.drawdownFromAvgPct, -0.5, 1e-9, 'drawdown');
    assertClose(res.data.moveToBreakEvenPct, 1.0, 1e-9, 'break-even rally');
  });

  it('handles fractional shares and DRIP inclusion toggle accurately', () => {
    const baseLots = [
      { id: '1', date: '2024-01-02', shares: 2.5, price: 400, fee: 0, isDrip: false },
      { id: '2', date: '2024-04-02', shares: 0.5, price: 500, fee: 0, isDrip: true },
    ];

    const withDrip = calculatePosition({
      ticker: 'VOO',
      currency: 'USD',
      currentPrice: 520,
      includeDripInBasis: true,
      lots: baseLots,
    });
    assert.equal(withDrip.ok, true);
    if (!withDrip.ok) return;
    assertClose(withDrip.data.totalShares, 3, 1e-9);
    assertClose(withDrip.data.totalInvested, 1250, 1e-9);
    assertClose(withDrip.data.avgCostBasis, 1250 / 3, 1e-9);
    assertClose(withDrip.data.cashAvgCostBasis, 1000 / 3, 1e-9);
    assertClose(withDrip.data.taxAvgCostBasis, 1250 / 3, 1e-9);

    const withoutDrip = calculatePosition({
      ticker: 'VOO',
      currency: 'USD',
      currentPrice: 520,
      includeDripInBasis: false,
      lots: baseLots,
    });
    assert.equal(withoutDrip.ok, true);
    if (!withoutDrip.ok) return;
    assertClose(withoutDrip.data.totalShares, 3, 1e-9);
    assertClose(withoutDrip.data.totalInvested, 1000, 1e-9);
    assertClose(withoutDrip.data.avgCostBasis, 1000 / 3, 1e-9);
    assert.equal(withoutDrip.data.lots[1].includedInBasis, false);
    assert.equal(withoutDrip.data.lots[1].basisContribution, 0);
  });

  it('sorts lots chronologically regardless of input order', () => {
    const res = calculatePosition({
      ticker: 'AAPL',
      currency: 'USD',
      currentPrice: 200,
      includeDripInBasis: true,
      lots: [
        { id: 'late', date: '2024-09-01', shares: 10, price: 220, fee: 0, isDrip: false },
        { id: 'early', date: '2024-01-15', shares: 10, price: 180, fee: 0, isDrip: false },
      ],
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.data.lots[0].id, 'early');
    assert.equal(res.data.lots[1].id, 'late');
  });

  it('validates invalid inputs and lot limits', () => {
    const noLots = calculatePosition({
      ticker: 'X',
      currency: 'USD',
      currentPrice: 100,
      includeDripInBasis: true,
      lots: [],
    });
    assert.equal(noLots.ok, false);
    if (!noLots.ok) assert.equal(noLots.error, 'err_noLots');

    const badPrice = calculatePosition({
      ...DEFAULT_PRESET.position,
      currentPrice: 0,
    });
    assert.equal(badPrice.ok, false);
    if (!badPrice.ok) assert.equal(badPrice.error, 'err_invalidCurrentPrice');

    const badLotShares = calculatePosition({
      ...DEFAULT_PRESET.position,
      lots: [{ id: 'x', date: '2024-01-01', shares: -1, price: 100, fee: 0, isDrip: false }],
    });
    assert.equal(badLotShares.ok, false);
    if (!badLotShares.ok) {
      assert.equal(badLotShares.error, 'err_invalidLotShares');
      assert.equal(badLotShares.lotIndex, 0);
    }

    const badLotFee = calculatePosition({
      ...DEFAULT_PRESET.position,
      lots: [{ id: 'x', date: '2024-01-01', shares: 1, price: 100, fee: -5, isDrip: false }],
    });
    assert.equal(badLotFee.ok, false);
    if (!badLotFee.ok) assert.equal(badLotFee.error, 'err_invalidLotFee');

    const tooManyLots = Array.from({ length: LIMITS.maxLots + 1 }, (_, i) => ({
      id: `l-${i}`,
      date: '2024-01-01',
      shares: 1,
      price: 10,
      fee: 0,
      isDrip: false,
    }));
    const overflow = calculatePosition({
      ticker: 'X',
      currency: 'USD',
      currentPrice: 10,
      includeDripInBasis: true,
      lots: tooManyLots,
    });
    assert.equal(overflow.ok, false);
    if (!overflow.ok) assert.equal(overflow.error, 'err_tooManyLots');
  });
});

describe('stock-cost-basis-calculator / solveTargetAverage', () => {
  it('solves exact additional shares & cash for default worked example', () => {
    const pos = calculatePosition(DEFAULT_PRESET.position);
    assert.equal(pos.ok, true);
    if (!pos.ok) return;

    const solved = solveTargetAverage(pos.data, {
      targetAvgPrice: 120,
      buyPrice: 100,
      buyFee: 0,
    });
    assert.equal(solved.ok, true);
    if (!solved.ok) return;

    assert.equal(solved.data.status, 'solved');
    assertClose(solved.data.sharesNeeded, 45.2, 1e-9, 'sharesNeeded');
    assert.equal(solved.data.wholeSharesNeeded, 46);
    assertClose(solved.data.totalCashNeeded, 4520, 1e-9, 'totalCashNeeded');
    assertClose(solved.data.newTotalShares, 85.2, 1e-9, 'newTotalShares');
    assertClose(solved.data.newAvgCost, 120, 1e-9, 'newAvgCost');
  });

  it('includes planned trade fee accurately in solver equation', () => {
    const pos = calculatePosition(DEFAULT_PRESET.position);
    assert.equal(pos.ok, true);
    if (!pos.ok) return;

    const fee = 10;
    const solved = solveTargetAverage(pos.data, {
      targetAvgPrice: 120,
      buyPrice: 100,
      buyFee: fee,
    });
    assert.equal(solved.ok, true);
    if (!solved.ok) return;

    assert.equal(solved.data.status, 'solved');
    // (5704 + 10 - 4800) / (120 - 100) = 914 / 20 = 45.7 shares
    assertClose(solved.data.sharesNeeded, 45.7, 1e-9);
    assertClose(solved.data.totalCashNeeded, 4580, 1e-9);
    assertClose(solved.data.newAvgCost, 120, 1e-9);
  });

  it('detects already_at_or_below, buy_above_avg, and unreachable_below_buy boundaries', () => {
    const pos = calculatePosition(DEFAULT_PRESET.position);
    assert.equal(pos.ok, true);
    if (!pos.ok) return;

    const already = solveTargetAverage(pos.data, {
      targetAvgPrice: 150,
      buyPrice: 100,
      buyFee: 0,
    });
    assert.equal(already.ok, true);
    if (already.ok) assert.equal(already.data.status, 'already_at_or_below');

    const buyAbove = solveTargetAverage(pos.data, {
      targetAvgPrice: 130,
      buyPrice: 145,
      buyFee: 0,
    });
    assert.equal(buyAbove.ok, true);
    if (buyAbove.ok) assert.equal(buyAbove.data.status, 'buy_above_avg');

    const equalBuy = solveTargetAverage(pos.data, {
      targetAvgPrice: 100,
      buyPrice: 100,
      buyFee: 0,
    });
    assert.equal(equalBuy.ok, true);
    if (equalBuy.ok) assert.equal(equalBuy.data.status, 'unreachable_below_buy');

    const belowBuy = solveTargetAverage(pos.data, {
      targetAvgPrice: 95,
      buyPrice: 100,
      buyFee: 0,
    });
    assert.equal(belowBuy.ok, true);
    if (belowBuy.ok) assert.equal(belowBuy.data.status, 'unreachable_below_buy');
  });

  it('builds a strictly increasing hyperbolic target curve as target approaches buy price', () => {
    const pos = calculatePosition(DEFAULT_PRESET.position);
    assert.equal(pos.ok, true);
    if (!pos.ok) return;

    const curve = buildTargetCurve(pos.data, 100, 0, 16);
    assert.equal(curve.length, 16);
    for (let i = 1; i < curve.length; i += 1) {
      assert.ok(curve[i].targetAvgPrice < curve[i - 1].targetAvgPrice);
      assert.ok(curve[i].sharesNeeded > curve[i - 1].sharesNeeded);
    }
  });
});

describe('stock-cost-basis-calculator / simulateSale', () => {
  it('compares FIFO, LIFO, and Average Cost exactly on the default preset', () => {
    const pos = calculatePosition(DEFAULT_PRESET.position);
    assert.equal(pos.ok, true);
    if (!pos.ok) return;

    const sale = simulateSale(pos.data, DEFAULT_PRESET.sale);
    assert.equal(sale.ok, true);
    if (!sale.ok) return;

    const s = sale.data;
    assertClose(s.netProceeds, 2025, 1e-9, 'netProceeds');

    // FIFO: 10 @ 180.10 (1801) + 5 @ 150.10 (750.50) = 2551.50
    assertClose(s.methods.fifo.costBasisSold, 2551.5, 1e-9, 'FIFO basis');
    assertClose(s.methods.fifo.realizedGain, -526.5, 1e-9, 'FIFO gain');
    assertClose(s.methods.fifo.remainingAvgCost, 126.1, 1e-9, 'FIFO remaining avg');

    // LIFO: 15 @ 120.10 (1801.50)
    assertClose(s.methods.lifo.costBasisSold, 1801.5, 1e-9, 'LIFO basis');
    assertClose(s.methods.lifo.realizedGain, 223.5, 1e-9, 'LIFO gain');
    assertClose(s.methods.lifo.remainingAvgCost, 156.1, 1e-9, 'LIFO remaining avg');

    // Average Cost: 15 * 142.60 (2139)
    assertClose(s.methods.avg.costBasisSold, 2139, 1e-9, 'AVG basis');
    assertClose(s.methods.avg.realizedGain, -114, 1e-9, 'AVG gain');
    assertClose(s.methods.avg.remainingAvgCost, 142.6, 1e-9, 'AVG remaining avg');

    assert.equal(s.lowestTaxMethod, 'fifo');
    assertClose(s.gainSpread, 750, 1e-9, 'gainSpread');
  });

  it('deducts sell fee and handles full position liquidation cleanly', () => {
    const pos = calculatePosition(DEFAULT_PRESET.position);
    assert.equal(pos.ok, true);
    if (!pos.ok) return;

    const full = simulateSale(pos.data, {
      sellShares: 40,
      sellPrice: 150,
      sellFee: 5,
    });
    assert.equal(full.ok, true);
    if (!full.ok) return;

    // Net proceeds = 6000 - 5 = 5995; basis = 5704; realized gain = 291 under all 3 methods!
    assertClose(full.data.netProceeds, 5995, 1e-9);
    assertClose(full.data.methods.fifo.realizedGain, 291, 1e-9);
    assertClose(full.data.methods.lifo.realizedGain, 291, 1e-9);
    assertClose(full.data.methods.avg.realizedGain, 291, 1e-9);
    assertClose(full.data.gainSpread, 0, 1e-9);
    assertClose(full.data.methods.fifo.remainingShares, 0, 1e-9);
    assertClose(full.data.methods.fifo.remainingAvgCost, 0, 1e-9);
  });

  it('rejects selling more shares than held', () => {
    const pos = calculatePosition(DEFAULT_PRESET.position);
    assert.equal(pos.ok, true);
    if (!pos.ok) return;

    const tooMuch = simulateSale(pos.data, {
      sellShares: 41,
      sellPrice: 120,
      sellFee: 0,
    });
    assert.equal(tooMuch.ok, false);
    if (!tooMuch.ok) assert.equal(tooMuch.error, 'err_sellExceedsShares');
  });
});

describe('stock-cost-basis-calculator / CSV & presets', () => {
  it('exports well-formed CSV without prefixing negative numbers and neutralizes formula injection', () => {
    const pos = calculatePosition({
      ...DEFAULT_PRESET.position,
      ticker: '=CMD|calc',
    });
    assert.equal(pos.ok, true);
    if (!pos.ok) return;

    const sale = simulateSale(pos.data, DEFAULT_PRESET.sale);
    assert.equal(sale.ok, true);
    if (!sale.ok) return;

    const csv = buildPositionCsv(pos.data, sale.data, SAMPLE_CSV_HEADERS);
    assert.ok(csv.includes("Ticker,'=CMD|CALC"));
    assert.ok(csv.includes('FIFO,2025,2551.5,-526.5,126.1'));
    assert.ok(csv.includes('LIFO,2025,1801.5,223.5,156.1'));
    assert.ok(csv.includes('Average Cost,2025,2139,-114,142.6'));
    assert.ok(csv.includes('Move to break-even,42.6%'));
  });

  it('validates all 4 built-in presets end-to-end', () => {
    assert.equal(PRESETS.length, 4);
    for (const preset of PRESETS) {
      const pos = calculatePosition(preset.position);
      assert.equal(pos.ok, true, `preset ${preset.id} position`);
      if (!pos.ok) continue;

      const solver = solveTargetAverage(pos.data, preset.solver);
      assert.equal(solver.ok, true, `preset ${preset.id} solver`);

      const sale = simulateSale(pos.data, preset.sale);
      assert.equal(sale.ok, true, `preset ${preset.id} sale`);
    }
  });
});
