import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_DURATION_SEC,
  DEMO_SAMPLE_RATE,
  FADE_CURVE_IDS,
  PEAK_NORMALIZE_TARGET_DB,
  clamp,
  computeAudioMetrics,
  createDefaultConfig,
  dbToLinear,
  downsampleWaveform,
  encodeWavPcm,
  evaluateFadeGain,
  fadeEnvelopeAtFrame,
  formatDurationSec,
  generateDemoSynthTrack,
  linearToDb,
  parseWavHeader,
  processFadeAudio,
  sampleCurvePoints,
  validateFadeConfig,
  type FadeConfig,
} from '../src/apps/audio-fade-editor/fadeDsp.ts';

function approx(actual: number, expected: number, eps = 1e-4, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    msg ?? `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

test('evaluateFadeGain matches all 5 authentic formulas and monotonicity', () => {
  for (const curve of FADE_CURVE_IDS) {
    approx(evaluateFadeGain(0, curve), 0, 1e-9, `${curve} at u=0`);
    approx(evaluateFadeGain(1, curve), 1, 1e-9, `${curve} at u=1`);
    approx(evaluateFadeGain(-0.5, curve), 0, 1e-9, `${curve} clamped below 0`);
    approx(evaluateFadeGain(1.5, curve), 1, 1e-9, `${curve} clamped above 1`);

    let prev = -1;
    for (let i = 0; i <= 20; i++) {
      const g = evaluateFadeGain(i / 20, curve);
      assert.ok(g >= prev - 1e-12, `${curve} must be monotonic non-decreasing`);
      prev = g;
    }
  }

  // Exact midpoint values at u = 0.5
  approx(evaluateFadeGain(0.5, 'linear'), 0.5, 1e-9);
  approx(evaluateFadeGain(0.5, 'exponential'), 0.25, 1e-9);
  approx(evaluateFadeGain(0.5, 'logarithmic'), Math.SQRT1_2, 1e-9);
  approx(evaluateFadeGain(0.5, 'scurve'), 0.5, 1e-9);
  approx(evaluateFadeGain(0.5, 'equalPower'), Math.SQRT1_2, 1e-9);

  // Quarter-point check distinguishes s-curve from linear & equal-power from log
  approx(evaluateFadeGain(0.25, 'scurve'), 0.5 - 0.5 * Math.cos(Math.PI * 0.25), 1e-9);
  approx(evaluateFadeGain(0.25, 'equalPower'), Math.sin(Math.PI * 0.125), 1e-9);
  assert.ok(evaluateFadeGain(0.25, 'exponential') < evaluateFadeGain(0.25, 'linear'));
  assert.ok(evaluateFadeGain(0.25, 'logarithmic') > evaluateFadeGain(0.25, 'linear'));
});

test('fadeEnvelopeAtFrame gives zero-click endpoints and unity middle', () => {
  const total = 1000;
  approx(fadeEnvelopeAtFrame(0, total, 200, 300, 'linear', 'scurve'), 0, 1e-9);
  approx(fadeEnvelopeAtFrame(total - 1, total, 200, 300, 'linear', 'scurve'), 0, 1e-9);
  approx(fadeEnvelopeAtFrame(100, total, 200, 300, 'linear', 'scurve'), 0.5, 1e-9);
  approx(fadeEnvelopeAtFrame(200, total, 200, 300, 'linear', 'scurve'), 1.0, 1e-9);
  approx(fadeEnvelopeAtFrame(500, total, 200, 300, 'linear', 'scurve'), 1.0, 1e-9);
  approx(fadeEnvelopeAtFrame(total - 1 - 150, total, 200, 300, 'linear', 'scurve'), 0.5, 1e-6);

  // Zero fades leave signal at unity everywhere
  approx(fadeEnvelopeAtFrame(0, total, 0, 0, 'exponential', 'logarithmic'), 1.0, 1e-9);
  approx(fadeEnvelopeAtFrame(total - 1, total, 0, 0, 'exponential', 'logarithmic'), 1.0, 1e-9);
});

test('generateDemoSynthTrack produces 5s stereo track at -3.5 dBFS peak with abrupt edges', () => {
  const demo = generateDemoSynthTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
  assert.equal(demo.sampleRate, 44100);
  assert.equal(demo.channels.length, 2);
  assert.equal(demo.channels[0].length, 220500);
  assert.equal(demo.channels[1].length, 220500);

  const metrics = computeAudioMetrics(demo.channels, demo.sampleRate);
  approx(metrics.durationSec, 5.0, 1e-6);
  approx(metrics.peakDbfs, -3.5, 1e-3);
  assert.equal(metrics.clippedSamples, 0);

  // Confirm stereo width (L and R are not identical)
  let diffSum = 0;
  for (let i = 0; i < 1000; i++) {
    diffSum += Math.abs(demo.channels[0][i] - demo.channels[1][i]);
  }
  assert.ok(diffSum > 1, 'Demo synth track should be genuine stereo');
});

test('worked example: default 5.0s demo with 1.0s Equal-Power fade-in and 1.5s S-Curve fade-out', () => {
  const demo = generateDemoSynthTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
  const cfg = createDefaultConfig(DEMO_DURATION_SEC);
  assert.equal(validateFadeConfig(cfg, DEMO_DURATION_SEC).ok, true);

  const res = processFadeAudio(demo.channels, demo.sampleRate, cfg);
  assert.equal(res.fadeInFrames, 44100);
  assert.equal(res.fadeOutFrames, 66150);
  approx(res.beforeMetrics.peakDbfs, -3.5, 1e-3);
  approx(res.afterMetrics.peakDbfs, -3.5, 0.05);
  assert.ok(res.afterMetrics.rmsDbfs < res.beforeMetrics.rmsDbfs, 'Fades reduce overall RMS');
  assert.equal(res.processedChannels[0][0], 0);
  assert.equal(res.processedChannels[0][res.processedChannels[0].length - 1], 0);
  assert.equal(res.appliedGainDb, 0);

  // Verify 16-bit WAV export size & header
  const wav16 = encodeWavPcm(res.processedChannels, res.sampleRate, 16, true);
  const h16 = parseWavHeader(wav16);
  assert.equal(h16.totalBytes, 44 + 220500 * 2 * 2); // 882,044 bytes
  assert.equal(h16.bitsPerSample, 16);
  assert.equal(h16.numChannels, 2);
  assert.equal(h16.sampleRate, 44100);

  // Verify peak normalize -1.0 dBFS option
  const normCfg: FadeConfig = { ...cfg, normalizeEnabled: true, normalizeTargetDb: PEAK_NORMALIZE_TARGET_DB };
  const normRes = processFadeAudio(demo.channels, demo.sampleRate, normCfg);
  approx(normRes.afterMetrics.peakDbfs, -1.0, 1e-3);
  assert.ok(normRes.appliedGainDb > 2.4 && normRes.appliedGainDb < 2.7);
  assert.equal(normRes.afterMetrics.clippedSamples, 0);

  // Verify 24-bit WAV export size & header
  const wav24 = encodeWavPcm(normRes.processedChannels, normRes.sampleRate, 24, false);
  const h24 = parseWavHeader(wav24);
  assert.equal(h24.totalBytes, 44 + 220500 * 2 * 3); // 1,323,044 bytes
  assert.equal(h24.bitsPerSample, 24);
});

test('trim start and trim end isolate segment and bound fades cleanly', () => {
  const demo = generateDemoSynthTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
  const cfg: FadeConfig = {
    trimStartSec: 1.0,
    trimEndSec: 4.0,
    fadeInSec: 0.75,
    fadeOutSec: 1.5, // exactly 50% of 3.0s trimmed clip
    fadeInCurve: 'exponential',
    fadeOutCurve: 'logarithmic',
    normalizeEnabled: false,
    normalizeTargetDb: -1.0,
    bitDepth: 16,
    ditherEnabled: false,
  };
  assert.equal(validateFadeConfig(cfg, DEMO_DURATION_SEC).ok, true);

  const res = processFadeAudio(demo.channels, demo.sampleRate, cfg);
  assert.equal(res.trimStartFrame, 44100);
  assert.equal(res.trimEndFrame, 176400);
  assert.equal(res.processedChannels[0].length, 132300);
  approx(res.afterMetrics.durationSec, 3.0, 1e-6);
  assert.equal(res.processedChannels[0][0], 0);
  assert.equal(res.processedChannels[0][res.processedChannels[0].length - 1], 0);
});

test('validateFadeConfig catches all out-of-bounds and invalid inputs', () => {
  const base = createDefaultConfig(5.0);

  assert.deepEqual(validateFadeConfig({ ...base, trimStartSec: -0.1 }, 5.0), {
    ok: false,
    error: 'invalid_trim_range',
  });
  assert.deepEqual(validateFadeConfig({ ...base, trimEndSec: 5.5 }, 5.0), {
    ok: false,
    error: 'invalid_trim_range',
  });
  assert.deepEqual(validateFadeConfig({ ...base, trimStartSec: 3.0, trimEndSec: 2.0 }, 5.0), {
    ok: false,
    error: 'invalid_trim_range',
  });
  assert.deepEqual(
    validateFadeConfig({ ...base, trimStartSec: 2.0, trimEndSec: 2.02, fadeInSec: 0, fadeOutSec: 0 }, 5.0),
    { ok: false, error: 'trim_too_short' },
  );
  assert.deepEqual(validateFadeConfig({ ...base, fadeInSec: 2.6 }, 5.0), {
    ok: false,
    error: 'invalid_fade_in',
  });
  assert.deepEqual(validateFadeConfig({ ...base, fadeOutSec: 2.6 }, 5.0), {
    ok: false,
    error: 'invalid_fade_out',
  });
  assert.deepEqual(validateFadeConfig({ ...base, normalizeTargetDb: 3.0 }, 5.0), {
    ok: false,
    error: 'invalid_normalize_target',
  });
  assert.deepEqual(validateFadeConfig({ ...base, normalizeTargetDb: -24.0 }, 5.0), {
    ok: false,
    error: 'invalid_normalize_target',
  });
  assert.deepEqual(
    validateFadeConfig({ ...base, bitDepth: 32 as 16 }, 5.0),
    { ok: false, error: 'invalid_bit_depth' },
  );
  assert.deepEqual(
    validateFadeConfig({ ...base, fadeInCurve: 'cubic' as 'linear' }, 5.0),
    { ok: false, error: 'invalid_curve' },
  );
});

test('parseWavHeader rejects corrupted or truncated buffers', () => {
  assert.throws(() => parseWavHeader(new Uint8Array(10)));
  const valid = encodeWavPcm([new Float32Array(100)], 44100, 16, false);
  valid[0] = 0x58; // corrupt 'R'
  assert.throws(() => parseWavHeader(valid));
});

test('utility helpers work accurately', () => {
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(clamp(-2, 0, 1), 0);
  assert.equal(clamp(Number.NaN, 0.5, 1), 0.5);
  approx(dbToLinear(0), 1, 1e-9);
  approx(dbToLinear(-6.0206), 0.5, 1e-4);
  approx(linearToDb(0.5), -6.0206, 1e-4);
  assert.equal(linearToDb(0), -120);
  assert.equal(formatDurationSec(5), '0:05.00');
  assert.equal(formatDurationSec(72.345), '1:12.34');

  const pts = sampleCurvePoints('equalPower', 20);
  assert.equal(pts.length, 21);
  approx(pts[0].gain, 0, 1e-9);
  approx(pts[20].gain, 1, 1e-9);

  const buckets = downsampleWaveform([new Float32Array([0, 0.5, -0.8, 0.2])], 2);
  assert.equal(buckets.length, 2);
  assert.equal(buckets[0].max, 0.5);
  approx(buckets[1].min, -0.8, 1e-6);
});
