import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_INTERVAL_MS,
  MIN_INTERVAL_MS,
  SPEC_REFERENCE_ROWS,
  appendSamplesWithLimit,
  buildIntervalHistogram,
  buildTimeSeries,
  computePercentile,
  computePollingStats,
  computeStabilityTier,
  exportSamplesToCsv,
  formatDiagnosticReport,
  generateDemoTrace,
  isValidInterval,
  processPointerBatch,
  snapToStandardPollingRate,
  type PollingSample,
} from '../src/apps/mouse-polling-rate-checker/polling.ts';

function makeSamples(intervalsMs: number[], coalescedCount = 7): PollingSample[] {
  let timeMs = 0;
  return intervalsMs.map((dt, idx) => {
    timeMs += dt;
    return {
      index: idx + 1,
      timeMs,
      intervalMs: dt,
      hz: 1000 / dt,
      x: idx * 12,
      y: idx * 4,
      coalescedCount,
    };
  });
}

test('worked example: 10-sample gaming mouse burst matches exact published numbers', () => {
  const samples = makeSamples([1.0, 1.0, 0.9, 1.1, 1.0, 1.0, 1.2, 0.9, 1.0, 1.0], 7);
  const stats = computePollingStats(samples);

  assert.equal(stats.sampleCount, 10);
  assert.ok(Math.abs(stats.durationMs - 10.1) < 1e-9);
  assert.ok(Math.abs(stats.avgIntervalMs - 1.01) < 1e-9);
  assert.ok(Math.abs(stats.avgHz - 990.0990099) < 1e-4);
  assert.equal(stats.medianIntervalMs, 1);
  assert.equal(stats.medianHz, 1000);
  assert.ok(Math.abs(stats.peakHz - 1111.111111) < 1e-3);
  assert.ok(Math.abs(stats.intervalStdDevMs - 0.0830662) < 1e-5);
  assert.ok(Math.abs(stats.cvPercent - 8.22438) < 1e-3);
  assert.ok(Math.abs(stats.jitterMs - 0.1111111) < 1e-5);
  assert.equal(stats.closestSpecHz, 1000);
  assert.equal(stats.specIntervalMs, 1);
  assert.equal(stats.specDeviationPercent, 0);
  assert.ok(Math.abs(stats.withinSpecPercent - 0.9) < 1e-9);
  assert.equal(stats.stabilityTier, 'steady');
  assert.equal(stats.avgCoalescedPerEvent, 7);
});

test('snapToStandardPollingRate uses logarithmic midpoints across 125–8000 Hz', () => {
  assert.equal(snapToStandardPollingRate(125), 125);
  assert.equal(snapToStandardPollingRate(165), 125);
  assert.equal(snapToStandardPollingRate(190), 250);
  assert.equal(snapToStandardPollingRate(480), 500);
  assert.equal(snapToStandardPollingRate(995), 1000);
  assert.equal(snapToStandardPollingRate(1350), 1000);
  assert.equal(snapToStandardPollingRate(1500), 2000);
  assert.equal(snapToStandardPollingRate(3920), 4000);
  assert.equal(snapToStandardPollingRate(7850), 8000);
  assert.equal(snapToStandardPollingRate(12000), 8000);
  assert.equal(snapToStandardPollingRate(0), 125);
  assert.equal(snapToStandardPollingRate(-500), 125);
  assert.equal(snapToStandardPollingRate(Number.NaN), 125);
});

test('isValidInterval enforces strict lower and upper bounds', () => {
  assert.equal(isValidInterval(MIN_INTERVAL_MS), true);
  assert.equal(isValidInterval(MAX_INTERVAL_MS), true);
  assert.equal(isValidInterval(1), true);
  assert.equal(isValidInterval(0), false);
  assert.equal(isValidInterval(MIN_INTERVAL_MS - 0.01), false);
  assert.equal(isValidInterval(MAX_INTERVAL_MS + 1), false);
  assert.equal(isValidInterval(-1), false);
  assert.equal(isValidInterval(Number.POSITIVE_INFINITY), false);
  assert.equal(isValidInterval(Number.NaN), false);
});

test('processPointerBatch extracts coalesced intervals and skips duplicates/pauses', () => {
  const batch = [
    { timeMs: 100.0, x: 0, y: 0 }, // seed point
    { timeMs: 100.01, x: 1, y: 0 }, // duplicate (< 0.05 ms)
    { timeMs: 101.0, x: 5, y: 0 }, // valid 1.0 ms -> 1000 Hz
    { timeMs: 102.0, x: 10, y: 0 }, // valid 1.0 ms -> 1000 Hz
    { timeMs: 500.0, x: 12, y: 0 }, // pause (> 250 ms)
    { timeMs: 500.5, x: 16, y: 2 }, // valid 0.5 ms -> 2000 Hz
    { timeMs: Number.NaN, x: 20, y: 4 }, // invalid coordinate
  ];

  const result = processPointerBatch(batch, null, 1, 6);
  assert.equal(result.newSamples.length, 3);
  assert.equal(result.ignoredDuplicateCount, 2);
  assert.equal(result.ignoredPauseCount, 1);
  assert.equal(result.nextLastTimeMs, 500.5);
  assert.equal(result.nextIndex, 4);

  assert.equal(result.newSamples[0].index, 1);
  assert.ok(Math.abs(result.newSamples[0].intervalMs - 1.0) < 1e-9);
  assert.ok(Math.abs(result.newSamples[0].hz - 1000) < 1e-9);
  assert.equal(result.newSamples[0].coalescedCount, 6);
  assert.ok(Math.abs(result.newSamples[2].hz - 2000) < 1e-9);
});

test('computePollingStats handles empty and single-sample inputs cleanly', () => {
  const empty = computePollingStats([]);
  assert.equal(empty.sampleCount, 0);
  assert.equal(empty.avgHz, 0);
  assert.equal(empty.stabilityTier, 'insufficient');
  assert.equal(empty.closestSpecHz, 125);

  const single = computePollingStats(makeSamples([4.0], 2));
  assert.equal(single.sampleCount, 1);
  assert.equal(single.avgHz, 250);
  assert.equal(single.medianHz, 250);
  assert.equal(single.jitterMs, 0);
  assert.equal(single.intervalStdDevMs, 0);
  assert.equal(single.closestSpecHz, 250);
  assert.equal(single.withinSpecPercent, 1);
  assert.equal(single.stabilityTier, 'insufficient');
});

test('computeStabilityTier classifies locked, steady, moderate, jittery, and insufficient', () => {
  assert.equal(computeStabilityTier(5, 2, 1), 'insufficient');
  assert.equal(computeStabilityTier(50, 5, 0.92), 'locked');
  assert.equal(computeStabilityTier(50, 12, 0.78), 'steady');
  assert.equal(computeStabilityTier(50, 26, 0.5), 'moderate');
  assert.equal(computeStabilityTier(50, 48, 0.3), 'jittery');
});

test('computePercentile interpolates linearly and handles edge cases', () => {
  assert.equal(computePercentile([], 0.5), 0);
  assert.equal(computePercentile([42], 0.95), 42);
  assert.equal(computePercentile([10, 20, 30, 40], 0.5), 25);
  assert.equal(computePercentile([10, 20, 30, 40], 0), 10);
  assert.equal(computePercentile([10, 20, 30, 40], 1), 40);
});

test('appendSamplesWithLimit trims oldest samples when exceeding cap', () => {
  const existing = makeSamples([1, 2, 3]);
  const incoming = makeSamples([4, 5]).map((s, i) => ({ ...s, index: 4 + i }));
  const result = appendSamplesWithLimit(existing, incoming, 4);
  assert.equal(result.length, 4);
  assert.deepEqual(
    result.map((s) => s.index),
    [2, 3, 4, 5],
  );
});

test('buildIntervalHistogram sums fractions to 1 and marks closest spec bin', () => {
  const trace = generateDemoTrace('gaming-1000', 180);
  const stats = computePollingStats(trace);
  const bins = buildIntervalHistogram(trace, stats.specIntervalMs, 12);

  assert.equal(bins.length, 12);
  const fractionSum = bins.reduce((acc, b) => acc + b.fraction, 0);
  assert.ok(Math.abs(fractionSum - 1) < 1e-9);
  assert.equal(bins.filter((b) => b.isSpecBin).length, 1);
  assert.equal(bins[bins.length - 1].isOverflow, true);
  assert.deepEqual(buildIntervalHistogram([], 1, 12), []);
});

test('buildTimeSeries preserves peak marker and downsamples long traces', () => {
  const shortSamples = makeSamples([1.0, 0.5, 1.0, 2.0]);
  const shortSeries = buildTimeSeries(shortSamples, 120);
  assert.equal(shortSeries.length, 4);
  assert.equal(shortSeries.filter((p) => p.isPeak).length, 1);
  assert.equal(shortSeries[1].isPeak, true);

  const longTrace = generateDemoTrace('esports-4000', 600);
  const longSeries = buildTimeSeries(longTrace, 100);
  assert.equal(longSeries.length, 100);
  assert.equal(longSeries.filter((p) => p.isPeak).length, 1);
  assert.deepEqual(buildTimeSeries([]), []);
});

test('generateDemoTrace is deterministic and snaps accurately for all 3 profiles', () => {
  const officeA = generateDemoTrace('office-125', 180);
  const officeB = generateDemoTrace('office-125', 180);
  assert.deepEqual(officeA, officeB);

  const officeStats = computePollingStats(officeA);
  const gamingStats = computePollingStats(generateDemoTrace('gaming-1000', 180));
  const esportsStats = computePollingStats(generateDemoTrace('esports-4000', 180));

  assert.equal(officeStats.closestSpecHz, 125);
  assert.equal(gamingStats.closestSpecHz, 1000);
  assert.equal(esportsStats.closestSpecHz, 4000);
  assert.ok(officeStats.stabilityTier === 'locked' || officeStats.stabilityTier === 'steady');
  assert.ok(gamingStats.stabilityTier === 'locked' || gamingStats.stabilityTier === 'steady');
  assert.ok(esportsStats.stabilityTier === 'locked' || esportsStats.stabilityTier === 'steady');
});

test('SPEC_REFERENCE_ROWS covers all 7 standard polling rates with exact intervals', () => {
  assert.equal(SPEC_REFERENCE_ROWS.length, 7);
  for (const row of SPEC_REFERENCE_ROWS) {
    assert.ok(Math.abs(row.hz * row.intervalMs - 1000) < 1e-9);
  }
});

test('exportSamplesToCsv and formatDiagnosticReport produce clean structured text', () => {
  const samples = makeSamples([1.0, 0.8], 5);
  const csv = exportSamplesToCsv(samples);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0], 'sample,time_ms,interval_ms,hz,x,y,coalesced_count');
  assert.equal(lines[1], '1,1.000,1.000,1000.0,0.0,0.0,5');
  assert.equal(lines[2], '2,1.800,0.800,1250.0,12.0,4.0,5');

  const stats = computePollingStats(samples);
  const report = formatDiagnosticReport(stats, {
    title: 'Report',
    sourceLabel: 'Source',
    sourceValue: 'Live',
    modeLabel: 'Mode',
    modeValue: 'Coalesced',
    samplesLabel: 'Samples',
    durationLabel: 'Duration',
    currentHzLabel: 'Current',
    avgHzLabel: 'Average',
    medianHzLabel: 'Median',
    peakHzLabel: 'Peak',
    p95HzLabel: 'P95',
    closestSpecLabel: 'Spec',
    deviationLabel: 'dev',
    avgIntervalLabel: 'Avg dt',
    medianIntervalLabel: 'Med dt',
    p95IntervalLabel: 'P95 dt',
    stdDevLabel: 'Std dev',
    jitterLabel: 'Jitter',
    cvLabel: 'CV',
    withinSpecLabel: 'Within spec',
    stabilityLabel: 'Stability',
    stabilityValue: 'Collecting',
    coalescedLabel: 'Coalesced',
    hzUnit: 'Hz',
    msUnit: 'ms',
  });
  assert.ok(report.includes('Report'));
  assert.ok(report.includes('Samples: 2'));
  assert.ok(report.includes('Peak: 1250.0 Hz'));
});
