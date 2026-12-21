import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildSensitivityCsv,
  calculateBreakEven,
  clonePresetInput,
  compactNumberLabel,
  computeCrossoverBounds,
  escapeCsvCell,
  LIMITS,
  niceAxisScale,
  PRESETS,
  sumCostTotals,
  type BreakEvenInput,
} from '../src/apps/break-even-point-calculator/breakEven.ts';

function closeTo(actual: number, expected: number, eps = 1e-4, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    msg ?? `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

describe('break-even-point-calculator core logic', () => {
  it('matches the worked Specialty Coffee Shop example exactly', () => {
    const res = calculateBreakEven(clonePresetInput('coffee'));
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const d = res.data;

    closeTo(d.sellingPrice, 5.5);
    closeTo(d.totalFixedCosts, 12500);
    closeTo(d.variableDollarPerUnit, 1.5);
    closeTo(d.variablePercentTotal, 2.9);
    closeTo(d.variableCostPerUnit, 1.6595);
    closeTo(d.contributionMargin, 3.8405);
    closeTo(d.contributionMarginRatio * 100, 69.8273, 1e-3);

    closeTo(d.breakEvenUnitsExact, 3254.7845, 1e-3);
    assert.equal(d.breakEvenUnitsRounded, 3255);
    closeTo(d.breakEvenRevenue, 17901.3149, 1e-2);
    closeTo(d.breakEvenRevenueRounded, 17902.5, 1e-2);

    closeTo(d.targetProfitUnitsExact, 4556.6983, 1e-3);
    assert.equal(d.targetProfitUnitsRounded, 4557);
    closeTo(d.targetProfitRevenueRounded, 25063.5, 1e-2);

    closeTo(d.expectedRevenue, 24750);
    closeTo(d.expectedProfit, 4782.25);
    closeTo(d.marginOfSafetyUnits, 1245.2155, 1e-3);
    closeTo(d.marginOfSafetyRevenue, 6848.6851, 1e-2);
    closeTo(d.marginOfSafetyPct ?? 0, 27.6715, 1e-3);
    closeTo(d.dol ?? 0, 3.6138, 1e-3);
    closeTo(d.daysToBreakEven ?? 0, 21.6986, 1e-3);
    assert.equal(d.breaksEvenWithinMonth, true);
    closeTo(d.breakEvenPriceAtExpectedVolume ?? 0, 4.4055, 1e-3);

    const byId = new Map(d.scenarios.map((s) => [s.id, s]));
    assert.equal(byId.size, 5);
    assert.equal(byId.get('priceDown20')?.breakEvenUnitsRounded, 4509);
    closeTo(byId.get('priceDown20')?.profitAtExpectedVolume ?? 0, -24.2, 1e-2);
    assert.equal(byId.get('base')?.isBase, true);
    assert.equal(byId.get('priceUp20')?.breakEvenUnitsRounded, 2547);
    closeTo(byId.get('priceUp20')?.profitAtExpectedVolume ?? 0, 9588.7, 1e-2);
    assert.equal(byId.get('varDown15')?.breakEvenUnitsRounded, 3057);
    closeTo(byId.get('varDown15')?.profitAtExpectedVolume ?? 0, 5902.4125, 1e-2);
    assert.equal(byId.get('fixedUp25')?.breakEvenUnitsRounded, 4069);
    closeTo(byId.get('fixedUp25')?.profitAtExpectedVolume ?? 0, 1657.25, 1e-2);
  });

  it('produces valid results across all 4 realistic business presets', () => {
    assert.equal(PRESETS.length, 4);
    for (const preset of PRESETS) {
      const res = calculateBreakEven(clonePresetInput(preset.id));
      assert.equal(res.ok, true, `Preset ${preset.id} should succeed`);
      if (!res.ok) continue;
      assert.ok(res.data.contributionMargin > 0);
      assert.ok(res.data.breakEvenUnitsRounded > 0);
      assert.ok(res.data.targetProfitUnitsRounded >= res.data.breakEvenUnitsRounded);
      assert.equal(res.data.scenarios.length, 5);
      assert.equal(res.data.priceCurve.length, 15);
    }
  });

  it('handles exact integer break-even division without floating-point overshoot', () => {
    const input: BreakEvenInput = {
      sellingPrice: 1,
      fixedCosts: [{ id: 'f1', amount: 30 }],
      variableCosts: [{ id: 'v1', mode: 'perUnit', value: 0.7 }],
      expectedUnits: 100,
      targetProfit: 0,
    };
    const res = calculateBreakEven(input);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    closeTo(res.data.breakEvenUnitsExact, 100);
    assert.equal(res.data.breakEvenUnitsRounded, 100);
    closeTo(res.data.expectedProfit, 0);
    assert.equal(res.data.dol, null);
    closeTo(res.data.daysToBreakEven ?? 0, 30);
    assert.equal(res.data.breaksEvenWithinMonth, true);
  });

  it('handles zero fixed costs and zero expected units cleanly', () => {
    const input: BreakEvenInput = {
      sellingPrice: 25,
      fixedCosts: [],
      variableCosts: [{ id: 'v1', mode: 'perUnit', value: 10 }],
      expectedUnits: 0,
      targetProfit: 1500,
    };
    const res = calculateBreakEven(input);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.data.totalFixedCosts, 0);
    assert.equal(res.data.breakEvenUnitsExact, 0);
    assert.equal(res.data.breakEvenUnitsRounded, 0);
    assert.equal(res.data.targetProfitUnitsRounded, 100);
    assert.equal(res.data.marginOfSafetyPct, null);
    assert.equal(res.data.profitMarginPct, null);
    assert.equal(res.data.dol, null);
    assert.equal(res.data.daysToBreakEven, null);
    assert.equal(res.data.breakEvenPriceAtExpectedVolume, null);
    assert.ok(res.data.curveVolume >= 1);
  });

  it('reports negative margin of safety and null DOL when operating below break-even', () => {
    const input: BreakEvenInput = {
      sellingPrice: 50,
      fixedCosts: [{ id: 'f1', amount: 10000 }],
      variableCosts: [{ id: 'v1', mode: 'perUnit', value: 25 }],
      expectedUnits: 200,
      targetProfit: 5000,
    };
    const res = calculateBreakEven(input);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.data.breakEvenUnitsRounded, 400);
    assert.equal(res.data.expectedProfit, -5000);
    assert.equal(res.data.marginOfSafetyUnits, -200);
    closeTo(res.data.marginOfSafetyPct ?? 0, -100);
    assert.equal(res.data.dol, null);
    closeTo(res.data.daysToBreakEven ?? 0, 60);
    assert.equal(res.data.breaksEvenWithinMonth, false);
  });

  it('marks -20% price scenario as unprofitable when price drops below variable cost', () => {
    const input: BreakEvenInput = {
      sellingPrice: 10,
      fixedCosts: [{ id: 'f1', amount: 1000 }],
      variableCosts: [{ id: 'v1', mode: 'perUnit', value: 8.5 }],
      expectedUnits: 500,
      targetProfit: 500,
    };
    const res = calculateBreakEven(input);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const down20 = res.data.scenarios.find((s) => s.id === 'priceDown20');
    assert.ok(down20);
    assert.equal(down20.profitable, false);
    assert.equal(down20.breakEvenUnitsExact, null);
    assert.equal(down20.breakEvenUnitsRounded, null);
    assert.equal(down20.deltaVsBaseUnits, null);
    closeTo(down20.profitAtExpectedVolume, -1250);
  });

  it('aligns price sensitivity curve base point with expected profit', () => {
    const res = calculateBreakEven(clonePresetInput('saas'));
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const basePt = res.data.priceCurve.find((pt) => Math.abs(pt.priceFactor - 1) < 1e-9);
    assert.ok(basePt);
    closeTo(basePt.price, res.data.sellingPrice);
    closeTo(basePt.profit, res.data.expectedProfit);
  });

  it('rejects invalid and out-of-range inputs with explicit error codes', () => {
    const base = clonePresetInput('coffee');

    assert.deepEqual(calculateBreakEven({ ...base, sellingPrice: Number.NaN }), {
      ok: false,
      error: 'invalidNumber',
    });
    assert.deepEqual(calculateBreakEven({ ...base, sellingPrice: 0 }), {
      ok: false,
      error: 'sellingPriceRange',
    });
    assert.deepEqual(calculateBreakEven({ ...base, expectedUnits: -5 }), {
      ok: false,
      error: 'expectedUnitsRange',
    });
    assert.deepEqual(calculateBreakEven({ ...base, targetProfit: -1 }), {
      ok: false,
      error: 'targetProfitRange',
    });
    assert.deepEqual(
      calculateBreakEven({ ...base, fixedCosts: [{ id: 'a', amount: -10 }] }),
      { ok: false, error: 'fixedCostRange' },
    );
    assert.deepEqual(
      calculateBreakEven({
        ...base,
        variableCosts: [{ id: 'a', mode: 'perUnit', value: -1 }],
      }),
      { ok: false, error: 'variableCostDollarRange' },
    );
    assert.deepEqual(
      calculateBreakEven({
        ...base,
        variableCosts: [{ id: 'a', mode: 'percentOfPrice', value: 100 }],
      }),
      { ok: false, error: 'variableCostPercentRange' },
    );
    assert.deepEqual(
      calculateBreakEven({
        ...base,
        fixedCosts: Array.from({ length: LIMITS.maxItemsPerGroup + 1 }, (_, i) => ({
          id: `f-${i}`,
          amount: 10,
        })),
      }),
      { ok: false, error: 'tooManyItems' },
    );
    assert.deepEqual(
      calculateBreakEven({
        ...base,
        sellingPrice: 5,
        variableCosts: [{ id: 'v', mode: 'perUnit', value: 5 }],
      }),
      { ok: false, error: 'nonPositiveMargin' },
    );
    assert.deepEqual(
      calculateBreakEven({
        ...base,
        sellingPrice: 5,
        variableCosts: [
          { id: 'v1', mode: 'perUnit', value: 4 },
          { id: 'v2', mode: 'percentOfPrice', value: 25 },
        ],
      }),
      { ok: false, error: 'nonPositiveMargin' },
    );
  });

  it('escapes CSV formulas and special characters safely', () => {
    assert.equal(escapeCsvCell('-20% Price'), "'-20% Price");
    assert.equal(escapeCsvCell('+20% Price'), "'+20% Price");
    assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(escapeCsvCell('@cmd'), "'@cmd");
    assert.equal(escapeCsvCell('\tleadingTab'), "'\tleadingTab");
    assert.equal(escapeCsvCell('hello, "world"'), '"hello, ""world"""');
    assert.equal(escapeCsvCell(-24.2), '-24.2');
    assert.equal(escapeCsvCell(null), '');

    const res = calculateBreakEven(clonePresetInput('coffee'));
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const csv = buildSensitivityCsv(
      res.data.scenarios,
      {
        scenario: 'Scenario',
        sellingPrice: 'Price',
        fixedCosts: 'Fixed',
        variableCostPerUnit: 'Var/unit',
        contributionMargin: 'CM',
        cmRatioPct: 'CM %',
        breakEvenUnits: 'BEP Units',
        breakEvenRevenue: 'BEP Revenue',
        profitAtExpected: 'Profit',
        deltaUnitsVsBase: 'Delta',
      },
      (id) => (id === 'priceDown20' ? '-20% Price' : id === 'priceUp20' ? '+20% Price' : id),
      'No BEP',
    );
    const lines = csv.split('\n');
    assert.equal(lines.length, 6);
    assert.ok(lines[1].startsWith("'-20% Price,"));
    assert.ok(lines[3].startsWith("'+20% Price,"));
  });

  it('computes clean chart bounds, compact labels, and partial cost totals', () => {
    const scale = niceAxisScale(3254, 4);
    assert.ok(scale.max >= 3254);
    assert.ok(scale.step > 0);

    const res = calculateBreakEven(clonePresetInput('coffee'));
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const bounds = computeCrossoverBounds(res.data);
    assert.ok(bounds.xMax > res.data.breakEvenUnitsExact);
    assert.ok(bounds.yMax > res.data.breakEvenRevenue);

    assert.equal(compactNumberLabel(0), '0');
    assert.equal(compactNumberLabel(450), '450');
    assert.equal(compactNumberLabel(3250), '3.3k');
    assert.equal(compactNumberLabel(2500000), '2.5M');
    assert.equal(compactNumberLabel(-1200), '-1.2k');

    const totals = sumCostTotals(
      10,
      [{ id: 'f', amount: 500 }],
      [
        { id: 'v1', mode: 'perUnit', value: 2 },
        { id: 'v2', mode: 'percentOfPrice', value: 10 },
      ],
    );
    assert.equal(totals.totalFixedCosts, 500);
    assert.equal(totals.variableDollarPerUnit, 2);
    assert.equal(totals.variablePercentTotal, 10);
    assert.equal(totals.variableCostPerUnit, 3);
  });
});
