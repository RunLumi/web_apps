import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLIP_THRESHOLD_DBFS,
  DEFAULT_CALIBRATION_OFFSET_DB,
  MIN_DBFS,
  analyzeTimeDomainBuffer,
  appendHistoryEntry,
  buildCsvLog,
  buildDiagnosticReportText,
  buildDiagnostics,
  buildHistoryPolylinePoints,
  classifySignalHealth,
  computeCrestFactorDb,
  createEmptySessionStats,
  csvEscape,
  dbfsToEstimatedSpl,
  dbfsToLinear,
  dbfsToPercent,
  estimateNoiseFloor,
  evaluateDemoFrame,
  generateDemoSpectrum,
  generateDemoWaveform,
  linearToDbfs,
  resetPeakHold,
  updateSessionStats,
  validateCalibrationOffset,
} from '../src/apps/microphone-decibel-meter/acoustics.ts';

test('linearToDbfs and dbfsToLinear round-trip and handle edge values', () => {
  assert.equal(linearToDbfs(0), MIN_DBFS);
  assert.equal(linearToDbfs(-0.5), MIN_DBFS);
  assert.equal(linearToDbfs(Number.NaN), MIN_DBFS);
  assert.equal(linearToDbfs(1), 0);
  assert.equal(linearToDbfs(2), 0); // clamped to 0 dBFS
  assert.ok(Math.abs(linearToDbfs(0.5) - -6.0205999) < 1e-4);
  assert.equal(dbfsToLinear(MIN_DBFS), 0);
  assert.equal(dbfsToLinear(0), 1);
  assert.ok(Math.abs(dbfsToLinear(-12.0412) - 0.25) < 1e-4);
});

test('worked example: pure sine wave with peak amplitude 0.25', () => {
  const sampleCount = 4800; // exact integer cycles at 48 kHz for 100 Hz (10 cycles)
  const buffer = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    buffer[i] = 0.25 * Math.sin((2 * Math.PI * 10 * i) / sampleCount);
  }

  const metrics = analyzeTimeDomainBuffer(buffer, CLIP_THRESHOLD_DBFS);
  assert.ok(Math.abs(metrics.peakDbfs - -12.0412) < 0.01);
  assert.ok(Math.abs(metrics.rms - 0.25 / Math.SQRT2) < 1e-4);
  assert.ok(Math.abs(metrics.rmsDbfs - -15.0515) < 0.01);
  assert.ok(Math.abs(metrics.crestFactorDb - 3.0103) < 0.01);
  assert.equal(metrics.clippedSamples, 0);
  assert.equal(metrics.isFrameClipping, false);

  const health = classifySignalHealth(metrics.rmsDbfs, metrics.peakDbfs, metrics.isFrameClipping);
  assert.equal(health, 'ideal-voice');

  const estSpl = dbfsToEstimatedSpl(metrics.rmsDbfs, DEFAULT_CALIBRATION_OFFSET_DB);
  assert.ok(Math.abs(estSpl - 78.9485) < 0.01);
});

test('analyzeTimeDomainBuffer handles empty, NaN, and clipping samples', () => {
  const empty = analyzeTimeDomainBuffer([]);
  assert.equal(empty.rmsDbfs, MIN_DBFS);
  assert.equal(empty.peakDbfs, MIN_DBFS);
  assert.equal(empty.crestFactorDb, 0);
  assert.equal(empty.clippedSamples, 0);
  assert.equal(empty.isFrameClipping, false);

  const hot = analyzeTimeDomainBuffer([0.2, -0.96, 0.95, Number.NaN, 0.1]);
  assert.equal(hot.clippedSamples, 2); // -0.96 and 0.95 both >= 10^(-0.5/20) (~0.9441)
  assert.equal(hot.isFrameClipping, true);
  assert.equal(classifySignalHealth(hot.rmsDbfs, hot.peakDbfs, hot.isFrameClipping), 'clipping');
});

test('classifySignalHealth covers all bands cleanly', () => {
  assert.equal(classifySignalHealth(-80, -76), 'no-signal');
  assert.equal(classifySignalHealth(-45, -38), 'quiet');
  assert.equal(classifySignalHealth(-18, -12), 'ideal-voice');
  assert.equal(classifySignalHealth(-6, -1), 'ideal-voice');
  assert.equal(classifySignalHealth(-3, -0.8), 'hot');
  assert.equal(classifySignalHealth(-12, -0.2), 'clipping');
  assert.equal(classifySignalHealth(-14, -4, true), 'clipping');
});

test('validateCalibrationOffset enforces strict bounds', () => {
  assert.deepEqual(validateCalibrationOffset(94), { ok: true, calibrationOffsetDb: 94 });
  assert.deepEqual(validateCalibrationOffset(60), { ok: true, calibrationOffsetDb: 60 });
  assert.deepEqual(validateCalibrationOffset(115), { ok: true, calibrationOffsetDb: 115 });
  assert.deepEqual(validateCalibrationOffset(94.3), { ok: true, calibrationOffsetDb: 94.5 });
  assert.deepEqual(validateCalibrationOffset(59.9), { ok: false, error: 'invalid_calibration' });
  assert.deepEqual(validateCalibrationOffset(115.1), { ok: false, error: 'invalid_calibration' });
  assert.deepEqual(validateCalibrationOffset(Number.NaN), { ok: false, error: 'invalid_calibration' });
});

test('session stats track energy average, peak hold, clipping, noise floor, and resetPeakHold', () => {
  let stats = createEmptySessionStats();
  const quiet = analyzeTimeDomainBuffer([0.002, -0.002, 0.002, -0.002]);
  const voice = analyzeTimeDomainBuffer([0.2, -0.2, 0.2, -0.2]);
  const clip = analyzeTimeDomainBuffer([0.99, -0.99, 0.5, -0.5]);

  for (let i = 0; i < 6; i++) stats = updateSessionStats(stats, quiet);
  stats = updateSessionStats(stats, voice);
  stats = updateSessionStats(stats, clip);

  assert.equal(stats.samplesCount, 8);
  assert.equal(stats.clipEvents, 1);
  assert.equal(stats.clippedSamplesTotal, 2);
  assert.ok(stats.peakHoldDbfs >= clip.peakDbfs - 1e-6);
  // Noise floor should stay anchored near quiet room (~-54 dBFS), not dragged up by clip
  assert.ok(stats.noiseFloorDbfs <= -50);
  // Energy average should be meaningfully higher than arithmetic mean of dB because of clip power
  assert.ok(stats.avgDbfs > quiet.rmsDbfs);

  const reset = resetPeakHold(stats);
  assert.equal(reset.peakHoldDbfs, stats.recentRmsDbfs[stats.recentRmsDbfs.length - 1]);
  assert.equal(reset.clipEvents, stats.clipEvents);
});

test('estimateNoiseFloor handles empty arrays and percentiles', () => {
  assert.equal(estimateNoiseFloor([]), MIN_DBFS);
  assert.equal(estimateNoiseFloor([-10, -50, -40, -60, -20, -30, -55], 0.15), -60);
});

test('deterministic demo waveform, spectrum, and evaluateDemoFrame', () => {
  const voiceA = evaluateDemoFrame('voice-check', 0);
  const voiceB = evaluateDemoFrame('voice-check', 0);
  assert.deepEqual(voiceA, voiceB); // 100% deterministic initial SSR frame
  assert.ok(voiceA.rmsDbfs >= -24 && voiceA.rmsDbfs <= -6);
  assert.equal(voiceA.isFrameClipping, false);
  assert.equal(voiceA.spectrumBins.length, 32);

  const quiet = evaluateDemoFrame('quiet-room', 0);
  assert.ok(quiet.rmsDbfs < -48);
  assert.equal(quiet.isFrameClipping, false);

  // Hot clip scenario should hit clipping across a brief sweep
  let sawClip = false;
  for (let i = 0; i < 20; i++) {
    const frame = evaluateDemoFrame('hot-clip', i * 0.08);
    if (frame.isFrameClipping) sawClip = true;
  }
  assert.equal(sawClip, true);

  assert.equal(generateDemoWaveform('voice-check', 0, 128).length, 128);
  assert.equal(generateDemoSpectrum('quiet-room', 0.2, 16).length, 16);
});

test('diagnostics, history cap, polyline mapping, CSV export, and report text', () => {
  let stats = createEmptySessionStats();
  stats = updateSessionStats(stats, analyzeTimeDomainBuffer([0.002, -0.002]));
  const checks = buildDiagnostics({
    hasMicPermission: true,
    isDemoMode: false,
    sampleRateHz: 48000,
    channelCount: 1,
    stats,
    latestRmsDbfs: -20,
  });
  assert.equal(checks.length, 6);
  assert.ok(checks.every((c) => c.status === 'pass'));

  const pendingChecks = buildDiagnostics({
    hasMicPermission: false,
    isDemoMode: true,
    sampleRateHz: null,
    channelCount: null,
    stats: createEmptySessionStats(),
    latestRmsDbfs: MIN_DBFS,
  });
  assert.equal(pendingChecks.find((c) => c.id === 'permission')?.status, 'warn');
  assert.equal(pendingChecks.find((c) => c.id === 'signal')?.status, 'pending');

  let history = [] as ReturnType<typeof appendHistoryEntry>;
  for (let i = 1; i <= 5; i++) {
    history = appendHistoryEntry(
      history,
      {
        index: i,
        timestampMs: i * 100,
        rmsDbfs: -15,
        peakDbfs: -12,
        splDb: 79,
        health: 'ideal-voice',
        clipped: false,
      },
      3,
    );
  }
  assert.equal(history.length, 3);
  assert.equal(history[0].index, 3);

  const csv = buildCsvLog(history, 94);
  const lines = csv.split('\n');
  assert.equal(lines.length, 4);
  assert.equal(
    lines[0],
    'index,timestamp_ms,rms_dbfs,peak_dbfs,estimated_spl_db,calibration_offset_db,signal_health,clipped',
  );
  assert.equal(lines[1], '3,300,-15.00,-12.00,79.00,94.0,ideal-voice,no');
  assert.equal(csvEscape('a,b'), '"a,b"');

  const points = buildHistoryPolylinePoints([-96, -48, 0], 100, 100, 0);
  assert.equal(points, '0.0,100.0 50.0,50.0 100.0,0.0');
  assert.equal(computeCrestFactorDb(-12, -15), 3);
  assert.equal(dbfsToPercent(-48, -96, 0), 50);

  const report = buildDiagnosticReportText(
    {
      title: 'Report',
      mode: 'Mode',
      rms: 'RMS',
      peakHold: 'Peak Hold',
      min: 'Min',
      max: 'Max',
      avg: 'Avg',
      noiseFloor: 'Noise Floor',
      crestFactor: 'Crest',
      clips: 'Clips',
      estSpl: 'Est SPL',
      calibration: 'Offset',
      health: 'Health',
      sampleRate: 'Rate',
      channels: 'Channels',
      notAvailable: '-',
      note: 'Local only.',
    },
    {
      modeLabel: 'Demo',
      rmsDbfs: -15.1,
      peakHoldDbfs: -12.0,
      minDbfs: -22.0,
      maxDbfs: -11.5,
      avgDbfs: -14.8,
      noiseFloorDbfs: -54.0,
      crestFactorDb: 3.0,
      clipEvents: 0,
      estimatedSplDb: 78.9,
      calibrationOffsetDb: 94.0,
      healthLabel: 'Ideal voice',
      sampleRateHz: 48000,
      channelCount: 1,
    },
  );
  assert.match(report, /RMS: -15\.1 dBFS/);
  assert.match(report, /78\.9 dB SPL/);
  assert.match(report, /48000 Hz/);
});
