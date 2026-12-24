import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFunnelCsv,
  calculateFunnel,
  clicksExceedImpressions,
  DEFAULT_FUNNEL_INPUT,
  invalidFunnelFields,
  MAX_FUNNEL_VALUE,
  type FunnelInput,
} from '../src/apps/marketing-funnel-calculator/funnel.ts';

function assertClose(actual: number | null, expected: number, eps = 1e-6) {
  assert.notEqual(actual, null);
  assert(
    Math.abs((actual as number) - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

test('calculateFunnel matches worked default example exactly', () => {
  const res = calculateFunnel(DEFAULT_FUNNEL_INPUT);
  assert.notEqual(res, null);
  if (!res) return;

  assertClose(res.cpm, 12.5);
  assertClose(res.ctrPct, 2);
  assertClose(res.cpc, 0.625);
  assertClose(res.cvrPct, 3);
  assertClose(res.cpa, 2500 / 120);
  assertClose(res.aov, 80);
  assertClose(res.roas, 3.84);
  assertClose(res.profit, 7100);
  assertClose(res.roiPct, 284);
  assertClose(res.revenuePerClick, 2.4);
});

test('handles zero denominators gracefully with null metrics', () => {
  const allZero = calculateFunnel({
    spend: 0,
    impressions: 0,
    clicks: 0,
    conversions: 0,
    revenue: 0,
  });
  assert.notEqual(allZero, null);
  if (!allZero) return;

  assert.equal(allZero.cpm, null);
  assert.equal(allZero.ctrPct, null);
  assert.equal(allZero.cpc, null);
  assert.equal(allZero.cvrPct, null);
  assert.equal(allZero.cpa, null);
  assert.equal(allZero.roas, null);
  assert.equal(allZero.roiPct, null);
  assert.equal(allZero.aov, null);
  assert.equal(allZero.revenuePerClick, null);
  assert.equal(allZero.profit, 0);

  const organicOnly = calculateFunnel({
    spend: 0,
    impressions: 10000,
    clicks: 500,
    conversions: 25,
    revenue: 1500,
  });
  assert.notEqual(organicOnly, null);
  if (!organicOnly) return;

  assertClose(organicOnly.cpm, 0);
  assertClose(organicOnly.ctrPct, 5);
  assertClose(organicOnly.cpc, 0);
  assertClose(organicOnly.cvrPct, 5);
  assertClose(organicOnly.cpa, 0);
  assertClose(organicOnly.aov, 60);
  assertClose(organicOnly.revenuePerClick, 3);
  assert.equal(organicOnly.roas, null);
  assert.equal(organicOnly.roiPct, null);
  assertClose(organicOnly.profit, 1500);
});

test('handles negative profit and negative ROI accurately', () => {
  const loss = calculateFunnel({
    spend: 1000,
    impressions: 50000,
    clicks: 500,
    conversions: 5,
    revenue: 400,
  });
  assert.notEqual(loss, null);
  if (!loss) return;

  assertClose(loss.roas, 0.4);
  assertClose(loss.profit, -600);
  assertClose(loss.roiPct, -60);
  assertClose(loss.cpa, 200);
  assertClose(loss.aov, 80);
});

test('accepts upper bound values up to MAX_FUNNEL_VALUE', () => {
  const maxInput: FunnelInput = {
    spend: MAX_FUNNEL_VALUE,
    impressions: MAX_FUNNEL_VALUE,
    clicks: MAX_FUNNEL_VALUE,
    conversions: MAX_FUNNEL_VALUE,
    revenue: MAX_FUNNEL_VALUE,
  };
  const res = calculateFunnel(maxInput);
  assert.notEqual(res, null);
  if (!res) return;

  assertClose(res.cpm, 1000);
  assertClose(res.ctrPct, 100);
  assertClose(res.cpc, 1);
  assertClose(res.cvrPct, 100);
  assertClose(res.cpa, 1);
  assertClose(res.roas, 1);
  assertClose(res.profit, 0);
  assertClose(res.roiPct, 0);
});

test('returns null for negative, fractional counts, NaN, Infinity, or out-of-bounds inputs', () => {
  const invalidCases: Partial<FunnelInput>[] = [
    { spend: -0.01 },
    { impressions: -1 },
    { clicks: -1 },
    { conversions: -1 },
    { revenue: -1 },
    { impressions: 100.5 },
    { clicks: 12.3 },
    { conversions: 1.1 },
    { spend: MAX_FUNNEL_VALUE + 1 },
    { impressions: MAX_FUNNEL_VALUE + 1 },
    { clicks: MAX_FUNNEL_VALUE + 1 },
    { conversions: MAX_FUNNEL_VALUE + 1 },
    { revenue: MAX_FUNNEL_VALUE + 1 },
    { spend: Number.NaN },
    { revenue: Number.POSITIVE_INFINITY },
    { clicks: Number.NEGATIVE_INFINITY },
  ];

  for (const patch of invalidCases) {
    assert.equal(
      calculateFunnel({ ...DEFAULT_FUNNEL_INPUT, ...patch }),
      null,
      `Expected null for patch ${JSON.stringify(patch)}`,
    );
  }
});

test('flags clicks above impressions only for valid inputs, and still calculates the metrics', () => {
  const impossible: FunnelInput = { ...DEFAULT_FUNNEL_INPUT, impressions: 1000, clicks: 1500 };
  assert.equal(clicksExceedImpressions(impossible), true);
  assert.notEqual(calculateFunnel(impossible), null);
  assert.equal(clicksExceedImpressions({ ...impossible, clicks: 1000 }), false);
  assert.equal(clicksExceedImpressions(DEFAULT_FUNNEL_INPUT), false);
  assert.equal(clicksExceedImpressions({ ...impossible, clicks: 1500.5 }), false);
});

test('buildFunnelCsv produces RFC-4180 CSV with escaping and N/A handling', () => {
  const defaultMetrics = calculateFunnel(DEFAULT_FUNNEL_INPUT);
  assert.notEqual(defaultMetrics, null);
  if (!defaultMetrics) return;

  const csvDefault = buildFunnelCsv(DEFAULT_FUNNEL_INPUT, defaultMetrics, {
    metric: 'Metric, "Name"',
    value: 'Value',
    cpm: 'CPM',
    ctr: 'CTR (%)',
    cpc: 'CPC',
    roas: 'ROAS',
    profit: 'Net profit',
    roi: 'ROI (%)',
  });

  const lines = csvDefault.split('\r\n');
  assert.equal(lines[0], '"Metric, ""Name""",Value');
  assert(lines.includes('CPM,12.50'));
  assert(lines.includes('CTR (%),2.00'));
  assert(lines.includes('CPC,0.625'));
  assert(lines.includes('ROAS,3.84'));
  assert(lines.includes('Net profit,7100.00'));
  assert(lines.includes('ROI (%),284.00'));

  const zeroInput: FunnelInput = {
    spend: 0,
    impressions: 0,
    clicks: 0,
    conversions: 0,
    revenue: 0,
  };
  const zeroMetrics = calculateFunnel(zeroInput);
  assert.notEqual(zeroMetrics, null);
  if (!zeroMetrics) return;

  const csvZero = buildFunnelCsv(zeroInput, zeroMetrics, {
    cpm: 'CPM',
    roas: 'ROAS',
    notApplicable: 'N/A',
  });
  const zeroLines = csvZero.split('\r\n');
  assert(zeroLines.includes('CPM,N/A'));
  assert(zeroLines.includes('ROAS,N/A'));
});

test('buildFunnelCsv follows the locale layout: semicolons and decimal commas', () => {
  const metrics = calculateFunnel(DEFAULT_FUNNEL_INPUT);
  assert.ok(metrics);
  const layout = { delimiter: ';', decimal: ',' } as const;
  const lines = buildFunnelCsv(DEFAULT_FUNNEL_INPUT, metrics, {}, layout).split('\r\n');
  assert.equal(lines[0], 'Metric;Value');
  assert.equal(lines[1], 'Ad spend;2500,00');
  assert.equal(lines[6], 'CPM (cost per 1,000 impressions);12,50');
  assert.equal(lines[8], 'CPC (cost per click);0,625');
  assert.equal(lines[14], 'Net profit;7100,00');
  assert.equal(lines[15], 'ROI (%);284,00');
  const quoted = buildFunnelCsv(DEFAULT_FUNNEL_INPUT, metrics, { spend: 'Spend; net' }, layout);
  assert.equal(quoted.split('\r\n')[1], '"Spend; net";2500,00');
});

test('invalidFunnelFields names only the fields that block the calculation', () => {
  assert.deepEqual(invalidFunnelFields(DEFAULT_FUNNEL_INPUT), []);
  assert.deepEqual(
    invalidFunnelFields({
      spend: 0,
      impressions: 0,
      clicks: 0,
      conversions: 0,
      revenue: MAX_FUNNEL_VALUE,
    }),
    [],
  );
  assert.deepEqual(
    invalidFunnelFields({ ...DEFAULT_FUNNEL_INPUT, spend: Number.NaN, clicks: 1.5, revenue: -1 }),
    ['spend', 'clicks', 'revenue'],
  );
});

test('buildFunnelCsv marks percent rows with a unit exactly once', () => {
  const metrics = calculateFunnel(DEFAULT_FUNNEL_INPUT);
  assert.ok(metrics);
  const labels = { ctr: 'CTR (click-through rate)', cvr: 'CVR (%)', roi: 'ROI\uff08\uff05\uff09' };
  const lines = buildFunnelCsv(DEFAULT_FUNNEL_INPUT, metrics, labels).split('\r\n');
  assert(lines.includes('CTR (click-through rate) (%),2.00'));
  assert(lines.includes('CVR (%),3.00'));
  assert(lines.includes('ROI\uff08\uff05\uff09,284.00'));

  const zero: FunnelInput = { spend: 0, impressions: 0, clicks: 0, conversions: 0, revenue: 0 };
  const zeroMetrics = calculateFunnel(zero);
  assert.ok(zeroMetrics);
  const zeroLines = buildFunnelCsv(zero, zeroMetrics, labels).split('\r\n');
  assert(zeroLines.includes('CTR (click-through rate) (%),N/A'));
});
