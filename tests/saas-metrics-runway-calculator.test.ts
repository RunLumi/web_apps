import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCashChartGeometry,
  buildMrrChartGeometry,
  buildSaasCsv,
  DEFAULT_INPUT,
  forecastSaas,
  PRESETS,
  type SaasErrorCode,
  type SaasInput,
} from '../src/apps/saas-metrics-runway-calculator/saas.ts';

function approx(actual: number, expected: number, tolerance = 0.02, label?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label ?? 'value'}: expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test('seed-bootstrapped default matches exact worked example', () => {
  const res = forecastSaas(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);
  const d = res.data;

  assert.equal(d.schedule.length, 24);
  assert.equal(d.chartPoints.length, 25);

  const m1 = d.schedule[0];
  approx(m1.startingMrr, 25_000, 0.01, 'm1.startingMrr');
  approx(m1.newMrr, 1_500, 0.01, 'm1.newMrr');
  approx(m1.expansionMrr, 375, 0.01, 'm1.expansionMrr');
  approx(m1.churnedMrr, 1_000, 0.01, 'm1.churnedMrr');
  approx(m1.netNewMrr, 875, 0.01, 'm1.netNewMrr');
  approx(m1.endingMrr, 25_875, 0.01, 'm1.endingMrr');
  approx(m1.grossProfit, 20_700, 0.01, 'm1.grossProfit');
  approx(m1.acquisitionSpend, 6_000, 0.01, 'm1.acquisitionSpend');
  approx(m1.fixedOpEx, 38_000, 0.01, 'm1.fixedOpEx');
  approx(m1.netCashFlow, -23_300, 0.01, 'm1.netCashFlow');
  approx(m1.endingCash, 276_700, 0.01, 'm1.endingCash');

  approx(d.endingMrr, 40_937.55, 0.05, 'endingMrr');
  approx(d.endingArr, 491_250.55, 0.05, 'endingArr');
  approx(d.nrrAnnualizedPct, 73.8, 0.05, 'nrrAnnualizedPct');
  approx(d.grrAnnualizedPct, 61.27, 0.05, 'grrAnnualizedPct');
  assert.ok(d.ltv !== null);
  approx(d.ltv, 2_000, 0.01, 'ltv');
  assert.ok(d.ltvToCac !== null);
  approx(d.ltvToCac, 5.0, 0.01, 'ltvToCac');
  assert.ok(d.cacPaybackMonths !== null);
  approx(d.cacPaybackMonths, 5.0, 0.01, 'cacPaybackMonths');
  assert.ok(d.quickRatioMonth1 !== null);
  approx(d.quickRatioMonth1, 1.875, 0.001, 'quickRatioMonth1');
  assert.ok(d.steadyStateMrr !== null);
  approx(d.steadyStateMrr, 60_000, 0.01, 'steadyStateMrr');

  assert.equal(d.isDefaultAlive, false);
  assert.equal(d.cashOutMonth, 17);
  assert.ok(d.exactRunwayMonths !== null);
  approx(d.exactRunwayMonths, 16.02, 0.05, 'exactRunwayMonths');
  assert.equal(d.breakevenMonth, 77);
});

test('vc-growth preset shows net negative churn and default alive', () => {
  const res = forecastSaas(PRESETS['vc-growth']);
  if (!res.ok) assert.fail(res.error);
  const d = res.data;

  assert.ok(d.nrrAnnualizedPct > 119 && d.nrrAnnualizedPct < 120);
  assert.equal(d.steadyStateMrr, null);
  assert.equal(d.isDefaultAlive, true);
  assert.equal(d.cashOutMonth, null);
  assert.equal(d.breakevenMonth, 16);
  assert.ok(d.ruleOf40 !== null && d.ruleOf40 > 100);
  assert.ok(d.endingCash > 1_600_000);
});

test('ramen-saas preset is profitable from month 1', () => {
  const res = forecastSaas(PRESETS['ramen-saas']);
  if (!res.ok) assert.fail(res.error);
  const d = res.data;

  assert.equal(d.isDefaultAlive, true);
  assert.equal(d.breakevenMonth, 1);
  assert.equal(d.cashOutMonth, null);
  assert.equal(d.peakMonthlyBurn, 0);
  assert.ok(d.ltvToCac !== null && d.ltvToCac > 15);
  assert.ok(d.endingCash > d.input.startingCash);
});

test('high-churn preset shrinks MRR and depletes cash in month 7', () => {
  const res = forecastSaas(PRESETS['high-churn']);
  if (!res.ok) assert.fail(res.error);
  const d = res.data;

  assert.ok(d.endingMrr < d.input.startingMrr);
  assert.ok(d.quickRatioMonth1 !== null && d.quickRatioMonth1 < 1);
  assert.equal(d.isDefaultAlive, false);
  assert.equal(d.breakevenMonth, null);
  assert.equal(d.cashOutMonth, 7);
  assert.ok(d.exactRunwayMonths !== null);
  approx(d.exactRunwayMonths, 6.91, 0.05, 'high-churn exactRunwayMonths');
});

test('zero churn and zero CAC boundary behavior', () => {
  const input: SaasInput = {
    ...DEFAULT_INPUT,
    monthlyChurnPct: 0,
    monthlyExpansionPct: 2,
    cac: 0,
    horizonMonths: 12,
  };
  const res = forecastSaas(input);
  if (!res.ok) assert.fail(res.error);
  const d = res.data;

  assert.equal(d.ltv, null);
  assert.equal(d.ltvToCac, null);
  assert.equal(d.cacPaybackMonths, 0);
  assert.equal(d.quickRatioMonth1, null);
  approx(d.grrAnnualizedPct, 100, 0.001, 'grr at 0% churn');
  assert.ok(d.nrrAnnualizedPct > 126);
  assert.equal(d.steadyStateMrr, null);
  assert.equal(d.schedule.length, 12);
});

test('zero starting MRR and zero starting cash boundaries', () => {
  const input: SaasInput = {
    ...DEFAULT_INPUT,
    startingMrr: 0,
    startingCash: 0,
    horizonMonths: 6,
  };
  const res = forecastSaas(input);
  if (!res.ok) assert.fail(res.error);
  const d = res.data;

  assert.equal(d.schedule.length, 6);
  assert.equal(d.trailingAnnualGrowthPct, null);
  assert.equal(d.ruleOf40, null);
  assert.equal(d.isDefaultAlive, false);
  assert.equal(d.cashOutMonth, 1);
  assert.equal(d.exactRunwayMonths, 0);
});

test('100% monthly churn drains existing MRR cleanly', () => {
  const input: SaasInput = {
    ...DEFAULT_INPUT,
    monthlyChurnPct: 100,
    monthlyExpansionPct: 0,
    horizonMonths: 36,
  };
  const res = forecastSaas(input);
  if (!res.ok) assert.fail(res.error);
  const d = res.data;

  assert.equal(d.schedule.length, 36);
  approx(d.schedule[0].endingMrr, 1_500, 0.01, 'm1 after 100% churn');
  approx(d.grrAnnualizedPct, 0, 0.001, 'grr at 100% churn');
  approx(d.nrrAnnualizedPct, 0, 0.001, 'nrr at 100% churn');
});

test('validation rejects invalid and out-of-range inputs', () => {
  const cases: { patch: Partial<SaasInput>; expected: SaasErrorCode }[] = [
    { patch: { startingMrr: Number.NaN }, expected: 'invalidNumber' },
    { patch: { arpu: Number.POSITIVE_INFINITY }, expected: 'invalidNumber' },
    { patch: { startingMrr: -1 }, expected: 'startingMrrRange' },
    { patch: { newCustomersPerMonth: -5 }, expected: 'newCustomersRange' },
    { patch: { arpu: 0 }, expected: 'arpuRange' },
    { patch: { monthlyChurnPct: -0.1 }, expected: 'churnRange' },
    { patch: { monthlyChurnPct: 101 }, expected: 'churnRange' },
    { patch: { monthlyExpansionPct: -1 }, expected: 'expansionRange' },
    { patch: { monthlyExpansionPct: 150 }, expected: 'expansionRange' },
    { patch: { grossMarginPct: 105 }, expected: 'grossMarginRange' },
    { patch: { cac: -10 }, expected: 'cacRange' },
    { patch: { startingCash: -100 }, expected: 'startingCashRange' },
    { patch: { monthlyFixedOpEx: -50 }, expected: 'opExRange' },
    { patch: { horizonMonths: 5 }, expected: 'horizonRange' },
    { patch: { horizonMonths: 37 }, expected: 'horizonRange' },
    { patch: { horizonMonths: 12.5 }, expected: 'horizonRange' },
  ];

  for (const tc of cases) {
    const res = forecastSaas({ ...DEFAULT_INPUT, ...tc.patch });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error, tc.expected);
    }
  }
});

test('SVG chart geometry produces valid paths and markers', () => {
  const res = forecastSaas(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const mrrGeo = buildMrrChartGeometry(res.data.chartPoints, res.data.steadyStateMrr);
  assert.equal(mrrGeo.coords.length, 25);
  assert.ok(mrrGeo.linePath.startsWith('M'));
  assert.ok(mrrGeo.areaPath.endsWith('Z'));
  assert.ok(!mrrGeo.linePath.includes('NaN'));
  assert.ok(mrrGeo.steadyStateY !== null);

  const mrrNoSteady = buildMrrChartGeometry(res.data.chartPoints, 9_999_999);
  assert.equal(mrrNoSteady.steadyStateY, null);

  const cashGeo = buildCashChartGeometry(res.data.chartPoints);
  assert.equal(cashGeo.coords.length, 25);
  assert.ok(cashGeo.linePath.startsWith('M'));
  assert.ok(!cashGeo.areaPath.includes('NaN'));
  assert.ok(cashGeo.minVal < 0);
  assert.ok(cashGeo.maxVal > 0);
  assert.ok(cashGeo.zeroY >= cashGeo.padTop && cashGeo.zeroY <= cashGeo.padTop + cashGeo.plotH);
});

test('buildSaasCsv escapes headers and emits exact rows', () => {
  const res = forecastSaas(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const csv = buildSaasCsv(res.data.schedule, {
    month: 'Month',
    startingMrr: 'Start, MRR',
    newMrr: 'New "MRR"',
    expansionMrr: 'Expansion',
    churnedMrr: 'Churned',
    netNewMrr: 'Net New',
    endingMrr: 'End MRR',
    endingArr: 'End ARR',
    grossProfit: 'Gross Profit',
    acquisitionSpend: 'CAC Spend',
    fixedOpEx: 'OpEx',
    netCashFlow: 'Net Cash',
    endingCash: 'End Cash',
    quickRatio: 'Quick Ratio',
  });

  const lines: string[] = csv.split('\n');
  assert.equal(lines.length, 25);
  assert.ok(lines[0].includes('"Start, MRR"'));
  assert.ok(lines[0].includes('"New ""MRR"""'));
  assert.equal(lines[1].split(',').length, 14);
  assert.ok(lines[1].startsWith('1,25000.00,1500.00,375.00,1000.00,875.00,25875.00'));
});
