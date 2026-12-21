import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AGE_BENCHMARKS,
  DEFAULT_VOLUME_PCT,
  MANUAL_FREQUENCIES_HZ,
  MAX_FREQ_HZ,
  MAX_SAFE_VOLUME_PCT,
  MIN_FREQ_HZ,
  applyManualBandStatus,
  applyThresholdMark,
  buildCsvReport,
  buildSummaryReport,
  clampFrequency,
  clampSweepDuration,
  clampVolumePct,
  compareToAgeBenchmark,
  countManualBands,
  createInitialManualMap,
  createInitialThresholds,
  deriveBoundsFromManual,
  estimateAgeBand,
  formatFreqWithUnit,
  formatShortFreq,
  freqToLogRatio,
  freqToSweepProgress,
  frequencyRatio,
  getBestLowerLimit,
  getBestUpperLimit,
  getChannelPan,
  getEarAsymmetryHz,
  getEffectiveThresholds,
  getVolumeSafetyLevel,
  isValidFrequency,
  logRatioToFreq,
  octaveSpan,
  roundDisplayFreq,
  sweepProgressToFreq,
  validateSettings,
  volumePctToSafeGain,
} from '../src/apps/hearing-frequency-range-test/hearing.ts';

test('logarithmic frequency mapping maps 20 Hz–20 kHz accurately and round-trips', () => {
  assert.equal(freqToLogRatio(MIN_FREQ_HZ), 0);
  assert.equal(freqToLogRatio(MAX_FREQ_HZ), 1);
  assert.ok(Math.abs(freqToLogRatio(200) - 1 / 3) < 1e-10);
  assert.ok(Math.abs(freqToLogRatio(2000) - 2 / 3) < 1e-10);
  assert.ok(Math.abs(freqToLogRatio(Math.sqrt(20 * 20000)) - 0.5) < 1e-10);

  for (const freq of [20, 60, 125, 440, 1000, 3400, 8000, 17400, 20000]) {
    const recovered = logRatioToFreq(freqToLogRatio(freq));
    assert.ok(Math.abs(recovered - freq) < 1e-6, `Expected ${freq}, got ${recovered}`);
  }
});

test('worked example: 30s upward sweep & 25 Hz–16,000 Hz range math', () => {
  // 30-second upward sweep positions
  assert.equal(roundDisplayFreq(sweepProgressToFreq(0 / 30, 'up')), 20);
  assert.ok(Math.abs(sweepProgressToFreq(10 / 30, 'up') - 200) < 1e-6);
  assert.equal(roundDisplayFreq(sweepProgressToFreq(15 / 30, 'up')), 632);
  assert.ok(Math.abs(sweepProgressToFreq(20 / 30, 'up') - 2000) < 1e-6);
  assert.equal(roundDisplayFreq(sweepProgressToFreq(30 / 30, 'up')), 20000);

  // User range: 25 Hz to 16,000 Hz
  assert.equal(frequencyRatio(25, 16000), 640);
  assert.equal(Number(octaveSpan(25, 16000).toFixed(2)), 9.32);

  // Compare 16,000 Hz against 20–29 reference band (15.5–18.5 kHz, midpoint 17 kHz)
  const cmp = compareToAgeBenchmark(16000, '20s');
  assert.equal(cmp.benchmark.bandLabel, '20–29');
  assert.equal(cmp.benchmark.typicalHighHz, 17000);
  assert.equal(cmp.deltaHz, -1000);
  assert.equal(cmp.status, 'within');
});

test('downward sweep reverses logarithmic progression cleanly', () => {
  assert.equal(roundDisplayFreq(sweepProgressToFreq(0, 'down')), 20000);
  assert.ok(Math.abs(sweepProgressToFreq(1 / 3, 'down') - 2000) < 1e-6);
  assert.ok(Math.abs(sweepProgressToFreq(2 / 3, 'down') - 200) < 1e-6);
  assert.equal(roundDisplayFreq(sweepProgressToFreq(1, 'down')), 20);
  assert.ok(Math.abs(freqToSweepProgress(2000, 'down') - 1 / 3) < 1e-10);
});

test('safety volume caps, gain scaling, and stereo panning stay strictly bounded', () => {
  assert.equal(DEFAULT_VOLUME_PCT, 20);
  assert.equal(MAX_SAFE_VOLUME_PCT, 50);

  assert.equal(clampVolumePct(-5), 1);
  assert.equal(clampVolumePct(100), 50);
  assert.equal(clampVolumePct(Number.NaN), 1);

  assert.equal(volumePctToSafeGain(0), 0);
  assert.equal(volumePctToSafeGain(50), 0.25);
  assert.equal(volumePctToSafeGain(200), 0.25);
  assert.ok(volumePctToSafeGain(20) > 0 && volumePctToSafeGain(20) < 0.08);

  assert.equal(getVolumeSafetyLevel(20), 'safe');
  assert.equal(getVolumeSafetyLevel(25), 'safe');
  assert.equal(getVolumeSafetyLevel(30), 'moderate');
  assert.equal(getVolumeSafetyLevel(40), 'caution');

  assert.equal(getChannelPan('both'), 0);
  assert.equal(getChannelPan('left'), -1);
  assert.equal(getChannelPan('right'), 1);
});

test('validation rejects invalid volume, duration, and frequency bounds', () => {
  assert.deepEqual(validateSettings({ volumePct: 20, sweepDurationSec: 30 }), { ok: true });
  assert.deepEqual(
    validateSettings({ volumePct: 20, sweepDurationSec: 30, customFreqHz: 440 }),
    { ok: true },
  );

  assert.deepEqual(validateSettings({ volumePct: 0, sweepDurationSec: 30 }), {
    ok: false,
    code: 'invalid_volume',
  });
  assert.deepEqual(validateSettings({ volumePct: 80, sweepDurationSec: 30 }), {
    ok: false,
    code: 'invalid_volume',
  });
  assert.deepEqual(validateSettings({ volumePct: 20, sweepDurationSec: 5 }), {
    ok: false,
    code: 'invalid_duration',
  });
  assert.deepEqual(validateSettings({ volumePct: 20, sweepDurationSec: 120 }), {
    ok: false,
    code: 'invalid_duration',
  });
  assert.deepEqual(
    validateSettings({ volumePct: 20, sweepDurationSec: 30, customFreqHz: 10 }),
    { ok: false, code: 'invalid_frequency' },
  );
  assert.deepEqual(
    validateSettings({ volumePct: 20, sweepDurationSec: 30, customFreqHz: 25000 }),
    { ok: false, code: 'invalid_frequency' },
  );

  assert.equal(isValidFrequency(Number.NaN), false);
  assert.equal(clampFrequency(5), 20);
  assert.equal(clampFrequency(50000), 20000);
  assert.equal(clampSweepDuration(2), 10);
  assert.equal(clampSweepDuration(200), 90);
});

test('threshold marks isolate channels and maintain lowHz <= highHz invariant', () => {
  let state = createInitialThresholds();
  state = applyThresholdMark(state, 'left', 40, 'low');
  state = applyThresholdMark(state, 'left', 15000, 'high');
  state = applyThresholdMark(state, 'right', 35, 'low');
  state = applyThresholdMark(state, 'right', 14200, 'high');

  assert.deepEqual(state.left, { lowHz: 40, highHz: 15000 });
  assert.deepEqual(state.right, { lowHz: 35, highHz: 14200 });
  assert.deepEqual(state.both, { lowHz: null, highHz: null });

  // Marking high lower than existing low adjusts low cleanly
  state = applyThresholdMark(state, 'both', 5000, 'low');
  state = applyThresholdMark(state, 'both', 3000, 'high');
  assert.deepEqual(state.both, { lowHz: 3000, highHz: 3000 });

  // Marking low higher than existing high adjusts high cleanly
  state = applyThresholdMark(state, 'both', 8000, 'low');
  assert.deepEqual(state.both, { lowHz: 8000, highHz: 8000 });
});

test('manual band checks merge cleanly with sweep thresholds and compute asymmetry', () => {
  assert.equal(MANUAL_FREQUENCIES_HZ.length, 18);
  let manual = createInitialManualMap();
  manual = applyManualBandStatus(manual, 'left', 60, 'heard');
  manual = applyManualBandStatus(manual, 'left', 16000, 'heard');
  manual = applyManualBandStatus(manual, 'left', 18000, 'not-heard');

  assert.deepEqual(countManualBands(manual.left), {
    heard: 2,
    notHeard: 1,
    untested: 15,
    total: 18,
  });
  assert.deepEqual(deriveBoundsFromManual(manual.left), { lowHz: 60, highHz: 16000 });

  let sweep = createInitialThresholds();
  sweep = applyThresholdMark(sweep, 'left', 30, 'low');
  sweep = applyThresholdMark(sweep, 'left', 15000, 'high');
  sweep = applyThresholdMark(sweep, 'right', 45, 'low');
  sweep = applyThresholdMark(sweep, 'right', 14500, 'high');

  const effective = getEffectiveThresholds(sweep, manual);
  assert.deepEqual(effective.left, { lowHz: 30, highHz: 16000 });
  assert.deepEqual(effective.right, { lowHz: 45, highHz: 14500 });
  assert.equal(getBestUpperLimit(effective), 16000);
  assert.equal(getBestLowerLimit(effective), 30);
  assert.equal(getEarAsymmetryHz(effective), 1500);
});

test('age benchmark estimation and comparisons handle all statuses', () => {
  assert.equal(AGE_BENCHMARKS.length, 6);
  assert.equal(estimateAgeBand(null), null);
  assert.equal(estimateAgeBand(19000)?.id, 'under20');
  assert.equal(estimateAgeBand(17200)?.id, '20s');
  assert.equal(estimateAgeBand(14000)?.id, '40s');
  assert.equal(estimateAgeBand(9500)?.id, '60plus');

  assert.equal(compareToAgeBenchmark(null, '30s').status, 'unknown');
  assert.equal(compareToAgeBenchmark(18000, '30s').status, 'above');
  assert.equal(compareToAgeBenchmark(15500, '30s').status, 'within');
  assert.equal(compareToAgeBenchmark(11000, '30s').status, 'below');
});

test('frequency formatters and CSV / summary report builders produce expected output', () => {
  assert.equal(formatShortFreq(20), '20');
  assert.equal(formatShortFreq(1000), '1k');
  assert.equal(formatShortFreq(17400), '17.4k');
  assert.equal(formatFreqWithUnit(500), '500 Hz');
  assert.equal(formatFreqWithUnit(16000), '16 kHz');
  assert.equal(formatFreqWithUnit(17400), '17.4 kHz');

  let thresholds = createInitialThresholds();
  thresholds = applyThresholdMark(thresholds, 'both', 25, 'low');
  thresholds = applyThresholdMark(thresholds, 'both', 16000, 'high');
  thresholds = applyThresholdMark(thresholds, 'left', 30, 'low');
  thresholds = applyThresholdMark(thresholds, 'left', 15500, 'high');
  thresholds = applyThresholdMark(thresholds, 'right', 30, 'low');
  thresholds = applyThresholdMark(thresholds, 'right', 15000, 'high');
  const manual = createInitialManualMap();

  const csv = buildCsvReport({
    thresholds,
    manualMap: manual,
    selectedAgeBand: '20s',
    volumePct: 20,
  });
  const rows = csv.split('\n');
  // 1 header + 3 channel summary rows + (3 channels * 18 manual frequencies) = 58 rows
  assert.equal(rows.length, 58);
  assert.ok(rows[0].startsWith('record_type,channel,frequency_hz'));
  assert.ok(rows[1].includes('threshold,both,,25,16000,9.32,within,20–29,17000,20'));

  const summary = buildSummaryReport({
    thresholds,
    manualMap: manual,
    selectedAgeBand: '20s',
    volumePct: 20,
    labels: {
      title: 'Hearing Summary',
      disclaimer: 'Not medical',
      volumeLabel: 'Volume',
      ageBandLabel: 'Age band',
      typicalLabel: 'midpoint',
      channelLabels: { both: 'Both', left: 'Left', right: 'Right' },
      notRecorded: 'not recorded',
      octavesUnit: 'octaves',
      asymmetryLabel: 'Asymmetry',
      estimatedBandLabel: 'Closest band',
      statusLabels: {
        above: 'Above',
        within: 'Within',
        below: 'Below',
        unknown: 'Unknown',
      },
    },
  });
  assert.ok(summary.includes('Both: 25 Hz – 16 kHz (9.32 octaves) [Within]'));
  assert.ok(summary.includes('Asymmetry: +500 Hz (L − R)'));
  assert.ok(summary.includes('Closest band: 30–39'));
});
