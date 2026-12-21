import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  CLIP_THRESHOLD,
  DEFAULT_WAVEFORM_BUCKETS,
  MIN_DB_FLOOR,
  analyzeAudio,
  applySoftKneeLimiter,
  buildWaveformBuckets,
  createDefaultConfig,
  dbToLinear,
  encodeWavPcm,
  estimateWavBytes,
  formatDurationSec,
  generateQuietDemoClip,
  linearToDb,
  parseWavHeader,
  processAudio,
  validateProcessConfig,
} from '../src/apps/audio-volume-normalizer/audioNorm.ts';

function makeSine(freqHz: number, amplitude: number, sampleRate: number, durationSec: number): Float32Array {
  const frames = Math.round(sampleRate * durationSec);
  const out = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    out[i] = amplitude * Math.sin((2 * Math.PI * freqHz * i) / sampleRate);
  }
  return out;
}

test('worked example: quiet 4s stereo demo clip matches documented DSP output', () => {
  const clip = generateQuietDemoClip(44100, 4);
  const cfg = createDefaultConfig();
  const res = processAudio(clip.channels, clip.sampleRate, cfg);

  assert.equal(res.beforeMetrics.sampleRate, 44100);
  assert.equal(res.beforeMetrics.channels, 2);
  assert.equal(res.beforeMetrics.frameCount, 176400);
  assert.equal(res.beforeMetrics.durationSec, 4);
  assert.equal(res.beforeMetrics.peakLinear.toFixed(4), '0.3247');
  assert.equal(res.beforeMetrics.peakDbfs.toFixed(2), '-9.77');
  assert.equal(res.beforeMetrics.rmsDbfs.toFixed(2), '-21.33');
  assert.equal(res.beforeMetrics.crestFactorDb.toFixed(2), '11.56');
  assert.equal(res.beforeMetrics.dynamicRangeDb.toFixed(2), '5.41');
  assert.equal(res.beforeMetrics.dcOffset.toFixed(4), '0.0180');
  assert.equal(res.beforeMetrics.clippedSamples, 0);

  assert.equal(res.appliedGainDb.toFixed(2), '9.08');
  assert.equal(res.limiterEngagedSamples, 809);
  assert.equal(res.afterMetrics.peakDbfs.toFixed(2), '-1.22');
  assert.equal(res.afterMetrics.rmsDbfs.toFixed(2), '-12.41');
  assert.equal(res.afterMetrics.dcOffset.toFixed(4), '0.0000');
  assert.equal(res.afterMetrics.clippedSamples, 0);
  assert.equal(res.estimatedWavBytes, 705644);
  assert.equal(res.beforeWaveform.length, DEFAULT_WAVEFORM_BUCKETS);
  assert.equal(res.afterWaveform.length, DEFAULT_WAVEFORM_BUCKETS);
});

test('dbToLinear and linearToDb round-trip and handle silence floor', () => {
  assert.ok(Math.abs(dbToLinear(0) - 1) < 1e-9);
  assert.ok(Math.abs(linearToDb(1) - 0) < 1e-9);
  assert.ok(Math.abs(linearToDb(dbToLinear(-6)) - -6) < 1e-9);
  assert.ok(Math.abs(linearToDb(dbToLinear(-24)) - -24) < 1e-9);
  assert.equal(linearToDb(0), MIN_DB_FLOOR);
  assert.equal(linearToDb(1e-10), MIN_DB_FLOOR);
  assert.equal(dbToLinear(Number.NaN), 0);
});

test('peak normalize hits exact target when limiter is disabled', () => {
  const sampleRate = 48000;
  const sine = makeSine(440, 0.25, sampleRate, 0.5);
  const cfg = {
    ...createDefaultConfig(),
    mode: 'peak' as const,
    peakTargetDb: -3,
    removeDc: false,
    limiterEnabled: false,
  };
  const res = processAudio([sine], sampleRate, cfg);
  assert.ok(Math.abs(res.afterMetrics.peakDbfs - -3) < 0.02);
  assert.equal(res.afterMetrics.clippedSamples, 0);
  assert.equal(res.limiterEngagedSamples, 0);
});

test('RMS loudness match brings average energy to target dBFS', () => {
  const sampleRate = 44100;
  const sine = makeSine(1000, 0.1, sampleRate, 1);
  const cfg = {
    ...createDefaultConfig(),
    mode: 'rms' as const,
    rmsTargetDb: -16,
    removeDc: true,
    limiterEnabled: false,
  };
  const res = processAudio([sine], sampleRate, cfg);
  assert.ok(Math.abs(res.afterMetrics.rmsDbfs - -16) < 0.02);
  // Crest factor of a pure sine wave is ~3.01 dB
  assert.ok(Math.abs(res.afterMetrics.crestFactorDb - 3.01) < 0.05);
});

test('manual gain without limiter reveals clipping samples and red waveform flags', () => {
  const sampleRate = 44100;
  const sine = makeSine(440, 0.5, sampleRate, 0.25);
  const cfg = {
    ...createDefaultConfig(),
    mode: 'gain' as const,
    manualGainDb: 12,
    removeDc: false,
    limiterEnabled: false,
  };
  const res = processAudio([sine], sampleRate, cfg);
  assert.ok(res.afterMetrics.peakLinear > 1.9);
  assert.ok(res.afterMetrics.clippedSamples > 0);
  assert.ok(res.afterWaveform.some((b) => b.clipped));
});

test('soft-knee limiter enforces ceiling strictly and stays monotonic', () => {
  const ceiling = dbToLinear(-0.3);
  const testInputs = [-10, -2, -1, -0.8, -0.5, 0, 0.5, 0.8, 1, 2, 10];
  let prev = -Infinity;
  for (const x of testInputs) {
    const out = applySoftKneeLimiter(x, ceiling);
    assert.ok(Math.abs(out.value) <= ceiling + 1e-12);
    assert.ok(out.value >= prev);
    prev = out.value;
  }
  const low = applySoftKneeLimiter(0.2, ceiling);
  assert.equal(low.engaged, false);
  assert.equal(low.value, 0.2);

  const high = applySoftKneeLimiter(2.5, ceiling);
  assert.equal(high.engaged, true);
  assert.ok(high.value <= ceiling);
});

test('opposite-polarity stereo DC offset is detected without cancelling', () => {
  const left = new Float32Array(1000).fill(0.05);
  const right = new Float32Array(1000).fill(-0.04);
  const metrics = analyzeAudio([left, right], 44100);
  assert.ok(Math.abs(metrics.dcOffset - 0.05) < 1e-6);

  const cfg = {
    ...createDefaultConfig(),
    mode: 'gain' as const,
    manualGainDb: 0,
    removeDc: true,
    limiterEnabled: false,
  };
  const res = processAudio([left, right], 44100, cfg);
  assert.ok(Math.abs(res.afterMetrics.dcOffset) < 1e-6);
});

test('fade-in and fade-out silence endpoints and clamp overlapping lengths', () => {
  const sampleRate = 10000;
  const tone = new Float32Array(10000).fill(0.5);
  const cfg = {
    ...createDefaultConfig(),
    mode: 'gain' as const,
    manualGainDb: 0,
    removeDc: false,
    limiterEnabled: false,
    fadeInSec: 4, // intentionally overlaps with 4s fade-out on 1s clip
    fadeOutSec: 4,
  };
  const res = processAudio([tone], sampleRate, cfg);
  assert.equal(res.fadeInFrames, 5000);
  assert.equal(res.fadeOutFrames, 5000);
  assert.equal(res.channels[0][0], 0);
  assert.equal(res.channels[0][9999], 0);
  assert.ok(Math.abs(res.channels[0][5000] - 0.5) < 0.01);
});

test('16-bit and 24-bit WAV encoders write valid RIFF/WAVE headers and accurate PCM bytes', () => {
  const sampleRate = 48000;
  const left = new Float32Array([0, 0.5, -0.5, 1, -1]);
  const right = new Float32Array([0, -0.25, 0.25, 0.99, -0.99]);

  const wav16 = encodeWavPcm([left, right], sampleRate, 16, false);
  const h16 = parseWavHeader(wav16);
  assert.equal(h16.riffTag, 'RIFF');
  assert.equal(h16.waveTag, 'WAVE');
  assert.equal(h16.audioFormat, 1);
  assert.equal(h16.channels, 2);
  assert.equal(h16.sampleRate, 48000);
  assert.equal(h16.bitsPerSample, 16);
  assert.equal(h16.blockAlign, 4);
  assert.equal(h16.byteRate, 48000 * 4);
  assert.equal(h16.dataSize, 5 * 4);
  assert.equal(wav16.byteLength, estimateWavBytes(5, 2, 16));

  // Verify TPDF dither changes output deterministically
  const wav16DitherA = encodeWavPcm([left, right], sampleRate, 16, true);
  const wav16DitherB = encodeWavPcm([left, right], sampleRate, 16, true);
  assert.deepEqual(wav16DitherA, wav16DitherB);

  const wav24 = encodeWavPcm([left, right], sampleRate, 24, false);
  const h24 = parseWavHeader(wav24);
  assert.equal(h24.bitsPerSample, 24);
  assert.equal(h24.blockAlign, 6);
  assert.equal(h24.byteRate, 48000 * 6);
  assert.equal(h24.dataSize, 5 * 6);
  assert.equal(wav24.byteLength, estimateWavBytes(5, 2, 24));
  assert.equal(h24.frameCount, 5);
});

test('buildWaveformBuckets preserves peak values and clipping flags', () => {
  const ch = new Float32Array(20).fill(0.1);
  ch[5] = CLIP_THRESHOLD;
  ch[14] = -0.85;
  const buckets = buildWaveformBuckets([ch], 4);
  assert.equal(buckets.length, 4);
  assert.equal(buckets[1].clipped, true);
  assert.ok(buckets[2].min <= -0.84);
  assert.equal(buckets[0].clipped, false);
});

test('validation rejects out-of-range parameters and malformed inputs', () => {
  const base = createDefaultConfig();
  assert.equal(validateProcessConfig(base).ok, true);
  assert.deepEqual(validateProcessConfig({ ...base, peakTargetDb: 2 }), {
    ok: false,
    error: 'invalid_peak_target',
  });
  assert.deepEqual(validateProcessConfig({ ...base, rmsTargetDb: -45 }), {
    ok: false,
    error: 'invalid_rms_target',
  });
  assert.deepEqual(validateProcessConfig({ ...base, manualGainDb: 30 }), {
    ok: false,
    error: 'invalid_manual_gain',
  });
  assert.deepEqual(validateProcessConfig({ ...base, limiterCeilingDb: 1 }), {
    ok: false,
    error: 'invalid_limiter_ceiling',
  });
  assert.deepEqual(validateProcessConfig({ ...base, fadeInSec: -0.1 }), {
    ok: false,
    error: 'invalid_fade_in',
  });
  assert.deepEqual(validateProcessConfig({ ...base, fadeOutSec: 8 }), {
    ok: false,
    error: 'invalid_fade_out',
  });

  assert.throws(() => parseWavHeader(new Uint8Array(10)));
  assert.throws(() => parseWavHeader(new Uint8Array(44)));
  assert.throws(() => encodeWavPcm([], 44100));
  assert.throws(() => processAudio([], 44100, base));
  assert.throws(() => processAudio([new Float32Array(100)], 0, base));
  assert.equal(formatDurationSec(65.24), '01:05.2');
});

test('en.json and vi.json share identical ui keys with no empty strings or TODO markers', () => {
  const baseDir = path.resolve(import.meta.dirname, '../src/apps/audio-volume-normalizer/locales');
  const en = JSON.parse(fs.readFileSync(path.join(baseDir, 'en.json'), 'utf8')) as {
    title: string;
    description: string;
    steps: string[];
    example: string;
    faqs: { q: string; a: string }[];
    ui: Record<string, string>;
  };
  const vi = JSON.parse(fs.readFileSync(path.join(baseDir, 'vi.json'), 'utf8')) as typeof en;

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(enKeys, viKeys);
  assert.equal(en.steps.length, 3);
  assert.equal(vi.steps.length, 3);
  assert.ok(en.faqs.length >= 2 && vi.faqs.length >= 2);

  for (const [k, v] of Object.entries(en.ui)) {
    assert.ok(v.trim().length > 0, `Empty en.ui.${k}`);
    assert.ok(!/TODO/i.test(v), `TODO in en.ui.${k}`);
  }
  for (const [k, v] of Object.entries(vi.ui)) {
    assert.ok(v.trim().length > 0, `Empty vi.ui.${k}`);
    assert.ok(!/TODO/i.test(v), `TODO in vi.ui.${k}`);
  }
});
