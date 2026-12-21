import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_FADE_IN_MS,
  DEFAULT_FADE_OUT_MS,
  DEMO_DURATION_SEC,
  DEMO_SAMPLE_RATE,
  HPF_CUTOFF_HZ,
  NORMALIZE_TARGET_DB,
  applyMicroFades,
  applyOnePoleHighPass,
  computeAudioMetrics,
  computeVuMeter,
  concatenateChunks,
  createDefaultCleanupConfig,
  dbToLinear,
  detectSpeechBounds,
  downsampleWaveform,
  encodeWavPcm16,
  formatTimer,
  formatTimestampMs,
  generateDemoVoiceMemo,
  normalizeToPeakDb,
  parseWavHeader,
  processMemoAudio,
  validateMemoConfig,
} from '../src/apps/voice-memo-recorder/memoDsp.ts';

test('generateDemoVoiceMemo is deterministic and matches worked example source metrics', () => {
  const a = generateDemoVoiceMemo(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
  const b = generateDemoVoiceMemo(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);

  assert.equal(a.length, 220500);
  assert.deepEqual(a.slice(0, 128), b.slice(0, 128));
  assert.deepEqual(a.slice(50000, 50128), b.slice(50000, 50128));

  const metrics = computeAudioMetrics([a], DEMO_SAMPLE_RATE);
  assert.equal(metrics.frameCount, 220500);
  assert.ok(Math.abs(metrics.durationSec - 5.0) < 1e-6);
  assert.ok(Math.abs(metrics.peakDbfs - -6.0) < 0.02);
  assert.ok(Math.abs(metrics.rmsDbfs - -19.47) < 0.05);
  assert.equal(metrics.clippedSamples, 0);
});

test('concatenateChunks merges Float32Array chunks accurately including empties', () => {
  assert.equal(concatenateChunks([]).length, 0);
  assert.equal(concatenateChunks([new Float32Array(0)]).length, 0);

  const c1 = new Float32Array([0.1, -0.2, 0.3]);
  const c2 = new Float32Array(0);
  const c3 = new Float32Array([0.4, -0.5]);
  const merged = concatenateChunks([c1, c2, c3]);

  assert.equal(merged.length, 5);
  assert.ok(Math.abs(merged[0] - 0.1) < 1e-6);
  assert.ok(Math.abs(merged[1] - -0.2) < 1e-6);
  assert.ok(Math.abs(merged[2] - 0.3) < 1e-6);
  assert.ok(Math.abs(merged[3] - 0.4) < 1e-6);
  assert.ok(Math.abs(merged[4] - -0.5) < 1e-6);
});

test('computeVuMeter calculates RMS/Peak dBFS and clipping accurately', () => {
  const emptyVu = computeVuMeter(new Float32Array(0));
  assert.equal(emptyVu.rmsDbfs, -120);
  assert.equal(emptyVu.levelFraction, 0);
  assert.equal(emptyVu.clipping, false);

  const halfDc = new Float32Array(1000).fill(0.5);
  const vu = computeVuMeter(halfDc, -60);
  assert.ok(Math.abs(vu.rmsDbfs - -6.0206) < 0.05);
  assert.ok(Math.abs(vu.peakDbfs - -6.0206) < 0.05);
  assert.ok(vu.levelFraction > 0.85 && vu.levelFraction < 0.95);
  assert.equal(vu.clipping, false);

  const hot = new Float32Array([0.2, 1.0, -0.4]);
  const hotVu = computeVuMeter(hot, -60);
  assert.equal(hotVu.clipping, true);
  assert.equal(hotVu.peakFraction, 1);
});

test('detectSpeechBounds reproduces worked example auto-trim bounds at -34 dBFS', () => {
  const demo = generateDemoVoiceMemo();
  const auto = detectSpeechBounds(demo, DEMO_SAMPLE_RATE, -34);

  assert.equal(auto.foundSpeech, true);
  assert.equal(auto.startFrame, 27342);
  assert.equal(auto.endFrame, 182574);
  assert.ok(Math.abs(auto.trimStartSec - 0.62) < 1e-3);
  assert.ok(Math.abs(auto.trimEndSec - 4.14) < 1e-3);
  assert.ok(Math.abs(auto.trimmedLeadingSec - 0.62) < 1e-3);
  assert.ok(Math.abs(auto.trimmedTrailingSec - 0.86) < 1e-3);

  // Silent buffer reports foundSpeech = false and preserves full span
  const silent = new Float32Array(DEMO_SAMPLE_RATE).fill(0);
  const silentAuto = detectSpeechBounds(silent, DEMO_SAMPLE_RATE, -34);
  assert.equal(silentAuto.foundSpeech, false);
  assert.equal(silentAuto.startFrame, 0);
  assert.equal(silentAuto.endFrame, DEMO_SAMPLE_RATE);
});

test('applyOnePoleHighPass attenuates DC and 40 Hz rumble while passing 400 Hz speech', () => {
  const sr = 16000;
  const n = 8000;

  // Constant DC offset decays cleanly toward 0
  const dc = new Float32Array(n).fill(0.5);
  const dcOut = applyOnePoleHighPass(dc, sr, HPF_CUTOFF_HZ);
  assert.ok(Math.abs(dcOut[dcOut.length - 1]) < 0.01);

  // Compare steady-state RMS of 35 Hz vs 400 Hz sine wave
  const low = new Float32Array(n);
  const mid = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    low[i] = Math.sin((2 * Math.PI * 35 * i) / sr);
    mid[i] = Math.sin((2 * Math.PI * 400 * i) / sr);
  }

  const lowRmsAfter = computeAudioMetrics([applyOnePoleHighPass(low, sr, HPF_CUTOFF_HZ).slice(2000)], sr).rmsLinear;
  const midRmsAfter = computeAudioMetrics([applyOnePoleHighPass(mid, sr, HPF_CUTOFF_HZ).slice(2000)], sr).rmsLinear;
  assert.ok(lowRmsAfter < 0.35, `Expected 35 Hz rumble attenuation, got RMS ${lowRmsAfter}`);
  assert.ok(midRmsAfter > 0.65, `Expected 400 Hz preservation, got RMS ${midRmsAfter}`);
});

test('applyMicroFades zeroes boundaries and preserves middle samples', () => {
  const sr = 1000;
  const buf = new Float32Array(1000).fill(0.8);
  const { output, fadeInFrames, fadeOutFrames } = applyMicroFades(buf, sr, 50, 100);

  assert.equal(fadeInFrames, 50);
  assert.equal(fadeOutFrames, 100);
  assert.equal(output[0], 0);
  assert.equal(output[output.length - 1], 0);
  assert.ok(Math.abs(output[500] - 0.8) < 1e-6);
});

test('normalizeToPeakDb scales to -1.0 dBFS cleanly and handles silence', () => {
  const silent = new Float32Array(100);
  const silentRes = normalizeToPeakDb(silent, NORMALIZE_TARGET_DB);
  assert.equal(silentRes.appliedGainDb, 0);

  const src = new Float32Array([0, dbToLinear(-6.0), -dbToLinear(-9.0)]);
  const norm = normalizeToPeakDb(src, -1.0);
  assert.ok(Math.abs(norm.appliedGainDb - 5.0) < 0.02);
  const peakAfter = computeAudioMetrics([norm.output], DEMO_SAMPLE_RATE).peakDbfs;
  assert.ok(Math.abs(peakAfter - -1.0) < 0.02);
});

test('validateMemoConfig enforces strict parameter bounds', () => {
  const valid = createDefaultCleanupConfig(5.0);
  assert.deepEqual(validateMemoConfig(valid, 5.0), { ok: true });

  assert.deepEqual(validateMemoConfig({ ...valid, trimStartSec: 4, trimEndSec: 2 }, 5.0), {
    ok: false,
    error: 'invalid_range',
  });
  assert.deepEqual(validateMemoConfig({ ...valid, trimStartSec: 1.0, trimEndSec: 1.05 }, 5.0), {
    ok: false,
    error: 'selection_too_short',
  });
  assert.deepEqual(validateMemoConfig({ ...valid, silenceThresholdDb: -60 }, 5.0), {
    ok: false,
    error: 'invalid_threshold',
  });
  assert.deepEqual(validateMemoConfig({ ...valid, silenceThresholdDb: -10 }, 5.0), {
    ok: false,
    error: 'invalid_threshold',
  });
  assert.deepEqual(validateMemoConfig({ ...valid, fadeInMs: 600 }, 5.0), {
    ok: false,
    error: 'invalid_fade_in',
  });
  assert.deepEqual(validateMemoConfig({ ...valid, fadeOutMs: -5 }, 5.0), {
    ok: false,
    error: 'invalid_fade_out',
  });
  assert.deepEqual(
    validateMemoConfig({ ...valid, channelMode: 'quad' as 'mono' }, 5.0),
    { ok: false, error: 'invalid_channel_mode' },
  );
});

test('processMemoAudio and encodeWavPcm16 match exact worked example values', () => {
  const demo = generateDemoVoiceMemo();
  const auto = detectSpeechBounds(demo, DEMO_SAMPLE_RATE, -34);

  const trimCfg = {
    trimStartSec: auto.trimStartSec,
    trimEndSec: auto.trimEndSec,
    silenceThresholdDb: -34,
    fadeInMs: DEFAULT_FADE_IN_MS,
    fadeOutMs: DEFAULT_FADE_OUT_MS,
    highPassEnabled: false,
    normalizeEnabled: false,
    channelMode: 'mono' as const,
  };

  const trimmed = processMemoAudio(demo, DEMO_SAMPLE_RATE, trimCfg);
  assert.equal(trimmed.afterMetrics.frameCount, 155232);
  assert.ok(Math.abs(trimmed.afterMetrics.durationSec - 3.52) < 1e-3);
  assert.ok(Math.abs(trimmed.afterMetrics.peakDbfs - -6.0) < 0.02);
  assert.ok(Math.abs(trimmed.afterMetrics.rmsDbfs - -17.95) < 0.05);

  const wavMono = encodeWavPcm16(trimmed.outputChannels, DEMO_SAMPLE_RATE);
  assert.equal(wavMono.byteLength, 310508);
  const monoHeader = parseWavHeader(wavMono);
  assert.equal(monoHeader.audioFormat, 1);
  assert.equal(monoHeader.numChannels, 1);
  assert.equal(monoHeader.sampleRate, DEMO_SAMPLE_RATE);
  assert.equal(monoHeader.bitsPerSample, 16);
  assert.equal(monoHeader.dataBytes, 155232 * 2);

  const cleanCfg = {
    ...trimCfg,
    highPassEnabled: true,
    normalizeEnabled: true,
    channelMode: 'stereo' as const,
  };
  const cleaned = processMemoAudio(demo, DEMO_SAMPLE_RATE, cleanCfg);
  assert.ok(Math.abs(cleaned.appliedGainDb - 4.41) < 0.05);
  assert.ok(Math.abs(cleaned.afterMetrics.peakDbfs - -1.0) < 0.02);
  assert.ok(Math.abs(cleaned.afterMetrics.rmsDbfs - -14.0) < 0.08);
  assert.equal(cleaned.afterMetrics.clippedSamples, 0);
  assert.equal(cleaned.outputChannels.length, 2);

  const wavStereo = encodeWavPcm16(cleaned.outputChannels, DEMO_SAMPLE_RATE);
  assert.equal(wavStereo.byteLength, 620972);
  const stereoHeader = parseWavHeader(wavStereo);
  assert.equal(stereoHeader.numChannels, 2);
  assert.equal(stereoHeader.blockAlign, 4);
  assert.equal(stereoHeader.dataBytes, 155232 * 4);
});

test('parseWavHeader rejects truncated or corrupted WAV buffers', () => {
  assert.throws(() => parseWavHeader(new Uint8Array(10)), /short/i);

  const valid = encodeWavPcm16([new Float32Array(16)], 16000);
  const badMagic = valid.slice();
  badMagic[0] = 0x58; // 'X' instead of 'R'
  assert.throws(() => parseWavHeader(badMagic), /header/i);

  const badSize = valid.slice(0, valid.byteLength - 2);
  assert.throws(() => parseWavHeader(badSize), /mismatch/i);
});

test('downsampleWaveform and time formatters produce expected output', () => {
  const demo = generateDemoVoiceMemo();
  const buckets = downsampleWaveform([demo], 100);
  assert.equal(buckets.length, 100);
  assert.ok(buckets.every((b) => b.min <= 0 && b.max >= 0 && b.min >= -1 && b.max <= 1));

  assert.equal(formatTimestampMs(0.62), '00:00.620');
  assert.equal(formatTimestampMs(65.125), '01:05.125');
  assert.equal(formatTimer(0), '00:00.0');
  assert.equal(formatTimer(72.39), '01:12.3');
});
