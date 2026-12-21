import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_HISTORY_FRAMES,
  NOMINAL_RATES,
  buildDiagnosticReport,
  buildIntervalHistogram,
  calculateStripPosition,
  calculateVsyncBarX,
  classifyFrameDelta,
  computeMedian,
  computeOnePercentLowFps,
  computeRefreshStats,
  computeStabilityGrade,
  computeStdDev,
  computeTrimmedMean,
  countDroppedFrames,
  detectThrottling,
  snapToNominalHz,
} from '../src/apps/screen-refresh-rate-tester/refresh.ts';

function approxEqual(actual: number, expected: number, tolerance = 0.02, label?: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label ?? 'value'}: expected ${expected} ± ${tolerance}, got ${actual}`,
  );
}

test('worked example from locales matches exact calculated values', () => {
  const deltas = [16.6, 16.7, 16.6, 16.8, 16.5, 16.7, 16.6, 16.7, 16.6, 33.4];
  const stats = computeRefreshStats(deltas);

  assert.equal(stats.totalFrames, 10);
  assert.equal(stats.windowFrames, 10);
  approxEqual(stats.medianDeltaMs, 16.65, 0.005, 'medianDeltaMs');
  approxEqual(stats.medianHz, 60.06, 0.02, 'medianHz');
  assert.equal(stats.nominalHz, 60);
  approxEqual(stats.nominalIntervalMs, 16.667, 0.01, 'nominalIntervalMs');
  approxEqual(stats.dropThresholdMs, 25.0, 0.01, 'dropThresholdMs');
  approxEqual(stats.trimmedMeanDeltaMs, 16.6625, 0.01, 'trimmedMeanDeltaMs');
  approxEqual(stats.trimmedMeanHz, 60.02, 0.02, 'trimmedMeanHz');
  assert.equal(stats.droppedFrames, 1);
  approxEqual(stats.dropRate, 0.1, 0.001, 'dropRate');
  approxEqual(stats.onePercentLowFps, 29.94, 0.02, 'onePercentLowFps');
  assert.equal(stats.isThrottled, false);
});

test('classifyFrameDelta handles normal, tiny, invalid, and throttled deltas', () => {
  assert.equal(classifyFrameDelta(16.67), 'accepted');
  assert.equal(classifyFrameDelta(0.5), 'accepted');
  assert.equal(classifyFrameDelta(1000), 'accepted');
  assert.equal(classifyFrameDelta(0), 'ignored_tiny');
  assert.equal(classifyFrameDelta(0.49), 'ignored_tiny');
  assert.equal(classifyFrameDelta(-5), 'ignored_tiny');
  assert.equal(classifyFrameDelta(Number.NaN), 'ignored_tiny');
  assert.equal(classifyFrameDelta(Number.POSITIVE_INFINITY), 'ignored_tiny');
  assert.equal(classifyFrameDelta(1000.1), 'throttled_gap');
  assert.equal(classifyFrameDelta(5000), 'throttled_gap');
});

test('snapToNominalHz snaps accurately across all display tiers', () => {
  for (const rate of NOMINAL_RATES) {
    assert.equal(snapToNominalHz(rate), rate);
  }
  assert.equal(snapToNominalHz(59.95), 59.94);
  assert.equal(snapToNominalHz(59.99), 60);
  assert.equal(snapToNominalHz(119.7), 120);
  assert.equal(snapToNominalHz(143.8), 144);
  assert.equal(snapToNominalHz(164.6), 165);
  assert.equal(snapToNominalHz(239.2), 240);
  assert.equal(snapToNominalHz(358.9), 360);
  assert.equal(snapToNominalHz(478.0), 480);
  assert.equal(snapToNominalHz(0), 0);
  assert.equal(snapToNominalHz(-60), 0);
  assert.equal(snapToNominalHz(Number.NaN), 0);
});

test('core statistical helpers handle spikes and edge inputs cleanly', () => {
  assert.equal(computeMedian([]), 0);
  assert.equal(computeMedian([8.3]), 8.3);
  assert.equal(computeMedian([8.2, 8.4]), 8.3);

  const spiky = [1, 8.3, 8.3, 8.3, 8.3, 8.3, 8.3, 8.3, 8.3, 95];
  approxEqual(computeTrimmedMean(spiky, 0.1), 8.3, 0.001, 'trimmedMean');
  assert.equal(computeTrimmedMean([]), 0);
  assert.equal(computeTrimmedMean([16.6]), 16.6);

  assert.equal(computeStdDev([16.6, 16.6, 16.6], 16.6), 0);
  assert.equal(computeStdDev([16.6], 16.6), 0);
  approxEqual(computeStdDev([10, 20], 15), 5, 0.001, 'stdDev');

  assert.equal(computeOnePercentLowFps([]), 0);
  const fps120 = new Array<number>(100).fill(8.333);
  fps120[99] = 25;
  approxEqual(computeOnePercentLowFps(fps120), 40, 0.05, 'onePercentLowFps');
});

test('dropped frame counting and stability grades behave as specified', () => {
  const nominal = 1000 / 120; // 8.333ms -> threshold 12.5ms
  assert.equal(countDroppedFrames([8.3, 8.4, 12.5, 12.51, 16.7], nominal), 2);
  assert.equal(countDroppedFrames([8.3, 8.4], 0), 0);

  assert.equal(computeStabilityGrade(0.2, 16.67, 0, 120), 'A+');
  assert.equal(computeStabilityGrade(1.2, 16.67, 0.004, 250), 'A');
  assert.equal(computeStabilityGrade(2.5, 16.67, 0.015, 200), 'B');
  assert.equal(computeStabilityGrade(5.0, 16.67, 0.04, 100), 'C');
  assert.equal(computeStabilityGrade(8.0, 16.67, 0.1, 100), 'D');
  assert.equal(computeStabilityGrade(0, 16.67, 0, 0), 'D');
});

test('throttling detection flags hidden tabs, long gaps, and <32Hz cadence', () => {
  assert.equal(detectThrottling(60, 0, false), false);
  assert.equal(detectThrottling(120, 0, false), false);
  assert.equal(detectThrottling(60, 0, true), true);
  assert.equal(detectThrottling(60, 1, false), true);
  assert.equal(detectThrottling(30, 0, false), true);
  assert.equal(detectThrottling(0, 0, false), false);
});

test('computeRefreshStats handles empty and invalid delta arrays gracefully', () => {
  const empty = computeRefreshStats([]);
  assert.equal(empty.totalFrames, 0);
  assert.equal(empty.windowFrames, 0);
  assert.equal(empty.nominalHz, 0);
  assert.equal(empty.stabilityGrade, 'D');
  assert.equal(empty.isThrottled, false);

  const garbage = computeRefreshStats([0, -10, Number.NaN, Number.POSITIVE_INFINITY, 2000], {
    throttledGaps: 1,
    isHidden: false,
  });
  assert.equal(garbage.windowFrames, 0);
  assert.equal(garbage.isThrottled, true);
});

test('buildIntervalHistogram preserves total count and flags nominal/drop bins', () => {
  assert.deepEqual(buildIntervalHistogram([], 16.67), []);

  const deltas = [
    16.5, 16.6, 16.6, 16.7, 16.7, 16.8,
    16.6, 16.7, 26.0, 33.4,
  ];
  const bins = buildIntervalHistogram(deltas, 1000 / 60, 8);
  assert.equal(bins.length, 8);

  const totalCount = bins.reduce((sum, bin) => sum + bin.count, 0);
  assert.equal(totalCount, deltas.length);

  const totalFraction = bins.reduce((sum, bin) => sum + bin.fraction, 0);
  approxEqual(totalFraction, 1, 0.001, 'totalFraction');

  assert.ok(bins.some((bin) => bin.isNominal), 'expected a nominal bin');
  assert.ok(bins.some((bin) => bin.isDrop && bin.count > 0), 'expected drop bin with dropped frames');
});

test('buildIntervalHistogram marks overflow bins when outliers exceed upper cap', () => {
  const deltas = [16.6, 16.6, 16.7, 120.0];
  const bins = buildIntervalHistogram(deltas, 16.67, 6);
  const last = bins[bins.length - 1];
  assert.ok(last.label.endsWith('+'), `expected overflow label ending with '+', got ${last.label}`);
  assert.equal(last.count, 1);
});

test('buildDiagnosticReport caps recentDeltasMs and outputs valid rounded JSON payload', () => {
  const deltas = Array.from({ length: 180 }, (_, i) => (i % 50 === 0 ? 16.71234 : 16.66667));
  const stats = computeRefreshStats(deltas);
  const histogram = buildIntervalHistogram(deltas, stats.nominalIntervalMs, 8);
  const report = buildDiagnosticReport(stats, deltas, histogram, {
    generatedAt: '2026-12-21T03:00:00.000Z',
    visibilityState: 'visible',
    speedPxPerSec: 960,
  });

  assert.equal(report.schemaVersion, 1);
  assert.equal(report.speedPxPerSec, 960);
  assert.equal(report.recentDeltasMs.length, MAX_HISTORY_FRAMES);
  assert.equal(report.stats.nominalHz, 60);
  assert.equal(report.stats.stabilityGrade, 'A+');
  assert.equal(typeof JSON.stringify(report), 'string');
});

test('motion strip and vsync ping-pong positioning helpers stay bounded and smooth', () => {
  assert.equal(calculateStripPosition(0, 960, 0, 60), 0);
  const p0 = calculateStripPosition(0, 500, 400, 50);
  assert.equal(p0, -50);
  const pWrap = calculateStripPosition(0.9, 500, 400, 50); // 450 % 450 = 0
  approxEqual(pWrap, -50, 0.001, 'strip wrap');

  assert.equal(calculateVsyncBarX(0, 500, 0), 0);
  assert.equal(calculateVsyncBarX(0, 500, 300), 0);
  approxEqual(calculateVsyncBarX(0.3, 500, 300), 150, 0.001, 'vsync forward');
  approxEqual(calculateVsyncBarX(0.6, 500, 300), 300, 0.001, 'vsync right edge');
  approxEqual(calculateVsyncBarX(0.9, 500, 300), 150, 0.001, 'vsync return');
  approxEqual(calculateVsyncBarX(1.2, 500, 300), 0, 0.001, 'vsync full cycle');
});
