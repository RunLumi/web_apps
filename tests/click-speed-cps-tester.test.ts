import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  analyzeRun,
  appendRipple,
  BUCKET_SECONDS,
  buildCurveGeometry,
  buildTimelineBuckets,
  computePeak1sCps,
  detectDoubleClicks,
  DOUBLE_CLICK_THRESHOLD_MS,
  DURATION_MODES,
  escapeCsvCell,
  findBestRecordId,
  formatHistoryCsv,
  getRankTier,
  initialSessionState,
  INPUT_MODES,
  isValidDurationMode,
  isValidInputMode,
  MAX_CLICKS_PER_RUN,
  MAX_HISTORY_ITEMS,
  normalizeTimestamps,
  sessionReducer,
  TECHNIQUE_GUIDE,
  type SessionRecord,
} from '../src/apps/click-speed-cps-tester/cps.ts';

describe('click-speed-cps-tester pure logic', () => {
  it('matches the exact worked example (5s, 35 clicks spaced every 140 ms)', () => {
    const timestamps = Array.from({ length: 35 }, (_, i) => i * 140);
    assert.equal(timestamps[0], 0);
    assert.equal(timestamps[timestamps.length - 1], 4760);

    const stats = analyzeRun(timestamps, 5);
    assert.equal(stats.durationSec, 5);
    assert.equal(stats.elapsedSec, 5);
    assert.equal(stats.totalClicks, 35);
    assert.equal(stats.cps, 7);
    assert.equal(stats.cpm, 420);
    assert.equal(stats.peak1sCps, 8);
    assert.equal(stats.intervalsMs.length, 34);
    assert.equal(stats.avgIntervalMs, 140);
    assert.equal(stats.minIntervalMs, 140);
    assert.equal(stats.maxIntervalMs, 140);
    assert.equal(stats.jitterStdMs, 0);
    assert.equal(stats.cv, 0);
    assert.equal(stats.consistencyFraction, 1);
    assert.equal(stats.anomalyCount, 0);
    assert.equal(stats.rank.id, 'rapid');
    assert.equal(stats.buckets.length, 5 / BUCKET_SECONDS);

    const totalBucketClicks = stats.buckets.reduce((sum, b) => sum + b.clicks, 0);
    assert.equal(totalBucketClicks, 35);
  });

  it('handles empty and single-click runs cleanly', () => {
    const empty = analyzeRun([], 5);
    assert.equal(empty.totalClicks, 0);
    assert.equal(empty.cps, 0);
    assert.equal(empty.cpm, 0);
    assert.equal(empty.peak1sCps, 0);
    assert.equal(empty.avgIntervalMs, null);
    assert.equal(empty.minIntervalMs, null);
    assert.equal(empty.maxIntervalMs, null);
    assert.equal(empty.jitterStdMs, null);
    assert.equal(empty.cv, null);
    assert.equal(empty.consistencyFraction, null);
    assert.equal(empty.anomalyCount, 0);
    assert.equal(empty.rank.id, 'turtle');
    assert.equal(empty.buckets.length, 20);
    assert.ok(empty.buckets.every((b) => b.clicks === 0 && b.cps === 0));

    const single = analyzeRun([250], 1);
    assert.equal(single.totalClicks, 1);
    assert.equal(single.cps, 1);
    assert.equal(single.peak1sCps, 1);
    assert.equal(single.avgIntervalMs, null);
    assert.equal(single.consistencyFraction, null);
    assert.equal(single.anomalyCount, 0);
    assert.equal(single.buckets.length, 4);
  });

  it('detects sub-15 ms double-click switch bounces with strict threshold', () => {
    assert.equal(DOUBLE_CLICK_THRESHOLD_MS, 15);
    const flagged = detectDoubleClicks([0, 12, 100, 114.9, 250, 265]);
    assert.equal(flagged.length, 2);
    assert.deepEqual(flagged[0], { index: 0, fromMs: 0, toMs: 12, gapMs: 12 });
    assert.equal(flagged[1].index, 2);
    assert.ok(flagged[1].gapMs < 15);

    const exactBoundary = analyzeRun([0, 15], 1);
    assert.equal(exactBoundary.anomalyCount, 0);
    assert.equal(exactBoundary.avgIntervalMs, 15);
    assert.equal(exactBoundary.jitterStdMs, 0);
    assert.equal(exactBoundary.consistencyFraction, 1);

    const subThreshold = analyzeRun([0, 12], 1);
    assert.equal(subThreshold.anomalyCount, 1);
    assert.equal(subThreshold.anomalies[0].gapMs, 12);
  });

  it('computes peak 1-second burst using a half-open 1,000 ms window', () => {
    const metronomic10 = Array.from({ length: 11 }, (_, i) => i * 100);
    assert.equal(computePeak1sCps(metronomic10), 10);

    const burstInMiddle = [0, 800, 2100, 2150, 2200, 2250, 2300, 2350, 2400, 4500];
    assert.equal(computePeak1sCps(burstInMiddle), 7);
    assert.equal(computePeak1sCps([]), 0);
  });

  it('calculates exact jitter σ and consistency for variable intervals', () => {
    // Gaps: 100, 300, 100, 300 -> mean = 200, variance = 10000, std = 100, cv = 0.5, consistency = 0.5
    const stats = analyzeRun([0, 100, 400, 500, 800], 5);
    assert.equal(stats.avgIntervalMs, 200);
    assert.equal(stats.minIntervalMs, 100);
    assert.equal(stats.maxIntervalMs, 300);
    assert.equal(stats.jitterStdMs, 100);
    assert.equal(stats.cv, 0.5);
    assert.equal(stats.consistencyFraction, 0.5);
  });

  it('clamps consistency to 0 when jitter exceeds mean interval', () => {
    // Gaps: 10, 10, 10, 500 -> mean = 132.5, std >> mean
    const stats = analyzeRun([0, 10, 20, 30, 530], 5);
    assert.equal(stats.consistencyFraction, 0);
    assert.ok(stats.cv !== null && stats.cv > 1);
    assert.equal(stats.anomalyCount, 3);
  });

  it('handles zero-gap identical timestamps without NaN', () => {
    const stats = analyzeRun([100, 100, 100], 1);
    assert.equal(stats.totalClicks, 3);
    assert.equal(stats.avgIntervalMs, 0);
    assert.equal(stats.jitterStdMs, 0);
    assert.equal(stats.cv, 0);
    assert.equal(stats.consistencyFraction, 0);
    assert.equal(stats.anomalyCount, 2);
  });

  it('normalizes out-of-range, non-finite, unsorted, and oversized timestamp lists', () => {
    const cleaned = normalizeTimestamps([5001, -5, Number.NaN, Infinity, 300, 0, 5000, 120], 5);
    assert.deepEqual(cleaned, [0, 120, 300, 5000]);

    const huge = Array.from({ length: MAX_CLICKS_PER_RUN + 50 }, (_, i) => i * 0.5);
    const capped = normalizeTimestamps(huge, 60);
    assert.equal(capped.length, MAX_CLICKS_PER_RUN);
  });

  it('places endpoint timestamp t = durationMs in the final bucket', () => {
    const buckets = buildTimelineBuckets([0, 5000], 5, 0.25);
    assert.equal(buckets.length, 20);
    assert.equal(buckets[0].clicks, 1);
    assert.equal(buckets[0].cps, 4);
    assert.equal(buckets[19].clicks, 1);
    assert.equal(buckets[19].cps, 4);
  });

  it('computes live CPS accurately using elapsedMs', () => {
    const live = analyzeRun([0, 100, 200, 300, 400], 5, 500);
    assert.equal(live.elapsedSec, 0.5);
    assert.equal(live.cps, 10);
    assert.equal(live.cpm, 600);
    assert.equal(live.rank.id, 'cheetah');
  });

  it('maps CPS values across all 7 rank tiers', () => {
    assert.equal(getRankTier(-2).id, 'turtle');
    assert.equal(getRankTier(2.99).id, 'turtle');
    assert.equal(getRankTier(3).id, 'steady');
    assert.equal(getRankTier(5).id, 'brisk');
    assert.equal(getRankTier(7).id, 'rapid');
    assert.equal(getRankTier(9).id, 'cheetah');
    assert.equal(getRankTier(12).id, 'butterfly');
    assert.equal(getRankTier(16).id, 'pro');
    assert.equal(getRankTier(28.5).id, 'pro');
  });

  it('validates duration and input modes and technique guide entries', () => {
    for (const d of DURATION_MODES) {
      assert.equal(isValidDurationMode(d), true);
    }
    assert.equal(isValidDurationMode(7), false);
    assert.equal(isValidDurationMode(0), false);

    for (const mode of INPUT_MODES) {
      assert.equal(isValidInputMode(mode), true);
    }
    assert.equal(isValidInputMode('middle'), false);

    assert.equal(TECHNIQUE_GUIDE.length, 5);
    for (const item of TECHNIQUE_GUIDE) {
      assert.ok(item.typicalMinCps > 0 && item.typicalMaxCps > item.typicalMinCps);
    }
  });

  it('bounds ripple pool size to prevent DOM lag during rapid clicking', () => {
    let pool: number[] = [];
    for (let i = 1; i <= 25; i += 1) {
      pool = appendRipple(pool, i, 5);
    }
    assert.deepEqual(pool, [21, 22, 23, 24, 25]);
  });

  it('manages session history immutably with cap and best-run detection', () => {
    let state = initialSessionState();
    const baseRecord: Omit<SessionRecord, 'id'> = {
      timestampIso: '2026-12-21T03:00:00.000Z',
      durationSec: 5,
      inputMode: 'left',
      totalClicks: 35,
      cps: 7,
      peak1sCps: 8,
      cpm: 420,
      avgIntervalMs: 140,
      jitterStdMs: 0,
      consistencyFraction: 1,
      anomalyCount: 0,
      rankId: 'rapid',
    };

    state = sessionReducer(state, { type: 'add', record: baseRecord });
    state = sessionReducer(state, {
      type: 'add',
      record: { ...baseRecord, cps: 9.2, totalClicks: 46, peak1sCps: 11, rankId: 'cheetah' },
    });
    state = sessionReducer(state, {
      type: 'add',
      record: { ...baseRecord, durationSec: 10, cps: 9.2, totalClicks: 92, peak1sCps: 11, rankId: 'cheetah' },
    });

    assert.equal(state.records.length, 3);
    assert.equal(findBestRecordId(state.records), 3); // same CPS & peak, higher totalClicks
    assert.equal(findBestRecordId(state.records, 5), 2);
    assert.equal(findBestRecordId(state.records, 60), null);

    state = sessionReducer(state, { type: 'remove', id: 3 });
    assert.equal(state.records.length, 2);
    assert.equal(findBestRecordId(state.records), 2);

    for (let i = 0; i < MAX_HISTORY_ITEMS + 10; i += 1) {
      state = sessionReducer(state, { type: 'add', record: baseRecord });
    }
    assert.equal(state.records.length, MAX_HISTORY_ITEMS);

    state = sessionReducer(state, { type: 'clear' });
    assert.equal(state.records.length, 0);
  });

  it('escapes CSV cells safely and formats session history CSV', () => {
    assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(escapeCsvCell('a,b'), '"a,b"');
    assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
    assert.equal(escapeCsvCell(null), '');

    const record: SessionRecord = {
      id: 1,
      timestampIso: '2026-12-21T03:00:00.000Z',
      durationSec: 5,
      inputMode: 'left',
      totalClicks: 35,
      cps: 7,
      peak1sCps: 8,
      cpm: 420,
      avgIntervalMs: 140,
      jitterStdMs: 0,
      consistencyFraction: 1,
      anomalyCount: 0,
      rankId: 'rapid',
    };
    const csv = formatHistoryCsv(
      [record],
      ['ts', 'dur', 'mode', 'clicks', 'cps', 'peak', 'cpm', 'avg', 'jitter', 'cons', 'bounces', 'rank'],
    );
    const lines = csv.split('\n');
    assert.equal(lines.length, 2);
    assert.equal(
      lines[1],
      '2026-12-21T03:00:00.000Z,5s,left,35,7.00,8,420,140.0,0.0,100,0,rapid',
    );
  });

  it('builds valid SVG curve geometry for both ready state and populated runs', () => {
    const emptyStats = analyzeRun([], 5);
    const emptyCurve = buildCurveGeometry(emptyStats.buckets, emptyStats.cps, 640, 210);
    assert.equal(emptyCurve.yMax, 10);
    assert.equal(emptyCurve.yTicks.length, 3);
    assert.equal(emptyCurve.xTicks.length, 3);
    assert.equal(emptyCurve.points.length, 20);
    assert.ok(emptyCurve.polyline.length > 0);
    assert.ok(emptyCurve.areaPolygon.length > 0);

    const populated = analyzeRun([0, 100, 200, 300, 400, 500, 600, 700, 800, 900], 1);
    const curve = buildCurveGeometry(populated.buckets, populated.cps, 640, 210);
    assert.ok(curve.yMax >= 16);
    assert.ok(curve.avgY >= curve.pad.top && curve.avgY <= curve.pad.top + curve.plotHeight);
    assert.equal(curve.points.length, 4);
    assert.ok(!curve.polyline.includes('NaN'));
  });
});
