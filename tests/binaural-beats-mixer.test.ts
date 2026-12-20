import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BRAINWAVE_BANDS,
  DEFAULT_SAMPLE_RATE,
  SOFT_LIMITER_CEILING,
  WAV_HEADER_BYTES,
  buildBeatWav,
  buildIsochronicCycleBuffer,
  buildWavePreviewData,
  clampBeatHz,
  clampCarrierHz,
  clampPct,
  classifyBrainwaveBand,
  computeBinauralFrequencies,
  computeFadeOutGain,
  computeIsochronicEnvelope,
  computeLoopPlan,
  computePeak,
  computeRms,
  computeSafeSoftLimit,
  computeStereoWavByteLength,
  encodeStereoWav16,
  formatBeatWavFilename,
  formatTimerClock,
  generatePinkNoiseChannel,
  getBandPreset,
  pointsToSvgPath,
  synthesizeBeatStereo,
} from '../src/apps/binaural-beats-mixer/beats.ts';

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(bytes[offset + i]);
  }
  return out;
}

test('worked example: Alpha 200 Hz carrier & 10 Hz beat matches exact math and 10 s WAV bytes', () => {
  const freqs = computeBinauralFrequencies(200, 10);
  assert.equal(freqs.ok, true);
  if (!freqs.ok) return;
  assert.equal(freqs.data.leftHz, 195);
  assert.equal(freqs.data.rightHz, 205);
  assert.equal(freqs.data.beatHz, 10);
  assert.equal(freqs.data.beatPeriodMs, 100);
  assert.equal(freqs.data.band, 'alpha');

  const plan = computeLoopPlan(200, 10, 10, DEFAULT_SAMPLE_RATE);
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.equal(plan.data.beatCycles, 100);
  assert.equal(plan.data.leftCycles, 1950);
  assert.equal(plan.data.rightCycles, 2050);
  assert.equal(plan.data.carrierCycles, 2000);
  assert.equal(plan.data.frameCount, 441000);
  assert.equal(plan.data.exactDurationSec, 10);
  assert.equal(computeStereoWavByteLength(plan.data.frameCount), 1764044);

  const wav = buildBeatWav({
    mode: 'binaural',
    carrierHz: 200,
    beatHz: 10,
    isochronicShape: 'smoothPulse',
    isochronicDepthPct: 85,
    tonePct: 65,
    pinkNoisePct: 0,
    volumePct: 35,
    durationSec: 10,
    sampleRate: DEFAULT_SAMPLE_RATE,
  });
  assert.equal(wav.ok, true);
  if (!wav.ok) return;
  assert.equal(wav.data.frameCount, 441000);
  assert.equal(wav.data.byteLength, 1764044);
  assert.equal(wav.data.bytes.length, 1764044);
});

test('carrier ± beat/2 math works across all 5 brainwave presets', () => {
  assert.equal(BRAINWAVE_BANDS.length, 5);
  const expected: Record<string, number> = {
    delta: 2,
    theta: 6,
    alpha: 10,
    beta: 18,
    gamma: 40,
  };
  for (const band of BRAINWAVE_BANDS) {
    assert.equal(band.presetBeatHz, expected[band.id]);
    assert.equal(getBandPreset(band.id).id, band.id);
    const res = computeBinauralFrequencies(band.presetCarrierHz, band.presetBeatHz);
    assert.equal(res.ok, true);
    if (!res.ok) continue;
    assert.equal(res.data.rightHz - res.data.leftHz, band.presetBeatHz);
    assert.equal((res.data.leftHz + res.data.rightHz) * 0.5, band.presetCarrierHz);
    assert.equal(res.data.band, band.id);
  }
});

test('band classification handles exact thresholds and clamping', () => {
  assert.equal(classifyBrainwaveBand(0.5), 'delta');
  assert.equal(classifyBrainwaveBand(3.9), 'delta');
  assert.equal(classifyBrainwaveBand(4), 'theta');
  assert.equal(classifyBrainwaveBand(7.9), 'theta');
  assert.equal(classifyBrainwaveBand(8), 'alpha');
  assert.equal(classifyBrainwaveBand(12.9), 'alpha');
  assert.equal(classifyBrainwaveBand(13), 'beta');
  assert.equal(classifyBrainwaveBand(29.9), 'beta');
  assert.equal(classifyBrainwaveBand(30), 'gamma');
  assert.equal(classifyBrainwaveBand(50), 'gamma');
  assert.equal(classifyBrainwaveBand(999), 'gamma');
  assert.equal(classifyBrainwaveBand(-5), 'delta');

  assert.equal(clampCarrierHz(10), 60);
  assert.equal(clampCarrierHz(9999), 600);
  assert.equal(clampCarrierHz(Number.NaN), 60);
  assert.equal(clampBeatHz(0.1), 0.5);
  assert.equal(clampBeatHz(99), 50);
  assert.equal(clampBeatHz(10.3), 10.5);
  assert.equal(clampPct(-20), 0);
  assert.equal(clampPct(150), 100);
});

test('invalid frequency, sample rate, and duration inputs return typed errors', () => {
  assert.deepEqual(computeBinauralFrequencies(59, 10), { ok: false, error: 'invalid_carrier_hz' });
  assert.deepEqual(computeBinauralFrequencies(601, 10), { ok: false, error: 'invalid_carrier_hz' });
  assert.deepEqual(computeBinauralFrequencies(Number.NaN, 10), { ok: false, error: 'invalid_carrier_hz' });
  assert.deepEqual(computeBinauralFrequencies(200, 0.4), { ok: false, error: 'invalid_beat_hz' });
  assert.deepEqual(computeBinauralFrequencies(200, 51), { ok: false, error: 'invalid_beat_hz' });

  assert.deepEqual(computeLoopPlan(200, 10, 10, 4000), { ok: false, error: 'invalid_sample_rate' });
  assert.deepEqual(computeLoopPlan(200, 10, 0.1, 44100), { ok: false, error: 'invalid_duration' });

  const empty = new Float32Array(0);
  assert.deepEqual(encodeStereoWav16(empty, empty, 44100), {
    ok: false,
    error: 'mismatched_or_empty_buffers',
  });
  assert.deepEqual(encodeStereoWav16(new Float32Array(16), new Float32Array(8), 44100), {
    ok: false,
    error: 'mismatched_or_empty_buffers',
  });
  assert.deepEqual(encodeStereoWav16(new Float32Array(16), new Float32Array(16), 1000), {
    ok: false,
    error: 'invalid_sample_rate',
  });
});

test('isochronic envelope stays strictly bounded in [0, 1] across shapes, depths, and phases', () => {
  const shapes = ['sine', 'smoothPulse'] as const;
  const depths = [0, 35, 85, 100];
  for (const shape of shapes) {
    for (const depth of depths) {
      let minVal = Infinity;
      let maxVal = -Infinity;
      for (let i = -100; i <= 500; i++) {
        const phase = (i / 100) * Math.PI * 2;
        const val = computeIsochronicEnvelope(phase, shape, depth);
        assert.ok(val >= 0 && val <= 1, `out of bounds: ${val} for ${shape} depth=${depth}`);
        if (val < minVal) minVal = val;
        if (val > maxVal) maxVal = val;
      }
      if (depth === 0) {
        assert.ok(Math.abs(minVal - 1) < 1e-6 && Math.abs(maxVal - 1) < 1e-6);
      } else if (depth === 100) {
        assert.ok(minVal < 0.01 && maxVal > 0.99);
      }
    }
  }

  // Starts cleanly at zero for click-free start at full depth
  assert.equal(computeIsochronicEnvelope(0, 'sine', 100), 0);
  assert.equal(computeIsochronicEnvelope(0, 'smoothPulse', 100), 0);

  // Cycle buffer integrity
  const buf = buildIsochronicCycleBuffer('smoothPulse', 512);
  assert.equal(buf.length, 512);
  assert.ok(buf[0] === 0);
  for (let i = 0; i < buf.length; i++) {
    assert.ok(buf[i] >= 0 && buf[i] <= 1);
  }
});

test('seamless loop continuity holds across binaural, isochronic, and dual modes', () => {
  const sampleRate = 22050;
  for (const mode of ['binaural', 'isochronic', 'dual'] as const) {
    const res = synthesizeBeatStereo({
      mode,
      carrierHz: 200,
      beatHz: 10,
      isochronicShape: 'smoothPulse',
      isochronicDepthPct: 90,
      tonePct: 70,
      pinkNoisePct: 0,
      volumePct: 50,
      sampleRate,
      targetDurationSec: 1,
    });
    assert.equal(res.ok, true);
    if (!res.ok) continue;

    const { left, right, peak } = res.data;
    assert.ok(peak > 0.05 && peak <= SOFT_LIMITER_CEILING);

    // Compare boundary jump (last -> first) against typical adjacent sample delta
    const stepL = Math.abs(left[1] - left[0]);
    const wrapL = Math.abs(left[0] - left[left.length - 1]);
    const stepR = Math.abs(right[1] - right[0]);
    const wrapR = Math.abs(right[0] - right[right.length - 1]);
    assert.ok(wrapL <= Math.max(0.02, stepL * 1.5), `left wrap discontinuity in ${mode}: ${wrapL} vs ${stepL}`);
    assert.ok(wrapR <= Math.max(0.02, stepR * 1.5), `right wrap discontinuity in ${mode}: ${wrapR} vs ${stepR}`);
  }
});

test('WAV RIFF header fields and byte length match 16-bit stereo PCM specification', () => {
  const wav = buildBeatWav({
    mode: 'dual',
    carrierHz: 240,
    beatHz: 18,
    isochronicShape: 'sine',
    isochronicDepthPct: 80,
    tonePct: 60,
    pinkNoisePct: 15,
    volumePct: 40,
    durationSec: 10,
    sampleRate: 16000,
  });
  assert.equal(wav.ok, true);
  if (!wav.ok) return;

  const { bytes, frameCount, byteLength } = wav.data;
  const view = new DataView(bytes.buffer);
  assert.equal(byteLength, WAV_HEADER_BYTES + frameCount * 4);
  assert.equal(readAscii(bytes, 0, 4), 'RIFF');
  assert.equal(view.getUint32(4, true), byteLength - 8);
  assert.equal(readAscii(bytes, 8, 4), 'WAVE');
  assert.equal(readAscii(bytes, 12, 4), 'fmt ');
  assert.equal(view.getUint32(16, true), 16);
  assert.equal(view.getUint16(20, true), 1); // PCM
  assert.equal(view.getUint16(22, true), 2); // Stereo
  assert.equal(view.getUint32(24, true), 16000);
  assert.equal(view.getUint32(28, true), 16000 * 4);
  assert.equal(view.getUint16(32, true), 4);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(readAscii(bytes, 36, 4), 'data');
  assert.equal(view.getUint32(40, true), frameCount * 4);
});

test('pink noise bed is deterministic, DC-removed, and soft-limited', () => {
  const a = generatePinkNoiseChannel(4096, 1234, 0.22);
  const b = generatePinkNoiseChannel(4096, 1234, 0.22);
  assert.equal(a.length, 4096);
  assert.equal(a[100], b[100]);

  let mean = 0;
  for (let i = 0; i < a.length; i++) mean += a[i];
  mean /= a.length;
  assert.ok(Math.abs(mean) < 1e-4);
  assert.ok(computeRms(a) > 0.12 && computeRms(a) < 0.28);
  assert.ok(computePeak(a) <= SOFT_LIMITER_CEILING);
  assert.ok(computeSafeSoftLimit(100) <= SOFT_LIMITER_CEILING);
  assert.equal(computeSafeSoftLimit(Number.NaN), 0);
});

test('session timer fade-out follows smooth raised-cosine curve and formats clocks cleanly', () => {
  assert.equal(computeFadeOutGain(60, 30), 1);
  assert.equal(computeFadeOutGain(30, 30), 1);
  assert.ok(Math.abs(computeFadeOutGain(15, 30) - 0.5) < 1e-6);
  assert.equal(computeFadeOutGain(0, 30), 0);
  assert.equal(computeFadeOutGain(-5, 30), 0);
  assert.ok(computeFadeOutGain(25, 30) > computeFadeOutGain(15, 30));
  assert.ok(computeFadeOutGain(15, 30) > computeFadeOutGain(5, 30));

  assert.equal(formatTimerClock(0), '00:00');
  assert.equal(formatTimerClock(65), '01:05');
  assert.equal(formatTimerClock(3661), '1:01:01');
  assert.equal(formatBeatWavFilename('binaural', 'alpha', 10, 10), 'lumi-binaural-alpha-10hz-10s-loop.wav');
  assert.equal(formatBeatWavFilename('dual', 'delta', 2.5, 20), 'lumi-dual-delta-2p5hz-20s-loop.wav');
});

test('wave preview data generates bounded SVG paths and flags visual scaling honestly', () => {
  const gammaPreview = buildWavePreviewData({
    mode: 'binaural',
    carrierHz: 320,
    beatHz: 40,
    isochronicShape: 'smoothPulse',
    isochronicDepthPct: 85,
    width: 540,
    height: 224,
  });
  assert.equal(gammaPreview.beatCyclesShown, 2);
  assert.equal(gammaPreview.windowDurationMs, 50);
  assert.equal(gammaPreview.trueCarrierRatio, 8);
  assert.equal(gammaPreview.isVisuallyScaled, false);
  const path = pointsToSvgPath(gammaPreview.points.map((p) => ({ x: p.x, y: p.yCombined })));
  assert.ok(path.startsWith('M '));
  assert.ok(!path.includes('NaN'));

  const deltaPreview = buildWavePreviewData({
    mode: 'isochronic',
    carrierHz: 140,
    beatHz: 2,
    isochronicShape: 'sine',
    isochronicDepthPct: 80,
    width: 540,
    height: 224,
  });
  assert.equal(deltaPreview.windowDurationMs, 1000);
  assert.equal(deltaPreview.isVisuallyScaled, true);
});
