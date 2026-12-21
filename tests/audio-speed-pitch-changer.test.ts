import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_GRAIN_MS,
  DEMO_DURATION_SEC,
  DEMO_SAMPLE_RATE,
  MUSICAL_PRESETS,
  applyPreset,
  buildSemitoneReferenceStrip,
  createDefaultConfig,
  deriveShiftParams,
  encodeWavPcm,
  formatDurationSec,
  generateDemoArpeggioTrack,
  parseWavHeader,
  processSpeedPitchAudio,
  ratioToSemitones,
  resampleCubic,
  semitoneToCents,
  semitoneToRatio,
  validateConfig,
  wsolaTimeStretch,
} from '../src/apps/audio-speed-pitch-changer/pitchSpeedDsp.ts';

/**
 * Estimates dominant frequency of a pure sine wave using positive-going zero crossings.
 */
function estimateFrequencyHz(signal: Float32Array, sampleRate: number): number {
  const start = Math.floor(signal.length * 0.15);
  const end = Math.floor(signal.length * 0.85);
  let crossings = 0;
  let firstIdx = -1;
  let lastIdx = -1;

  for (let i = start + 1; i < end; i++) {
    if (signal[i - 1] <= 0 && signal[i] > 0) {
      const frac = -signal[i - 1] / (signal[i] - signal[i - 1]);
      const exactIdx = i - 1 + frac;
      if (firstIdx < 0) firstIdx = exactIdx;
      lastIdx = exactIdx;
      crossings++;
    }
  }
  if (crossings < 2 || lastIdx <= firstIdx) return 0;
  const cycles = crossings - 1;
  return (cycles * sampleRate) / (lastIdx - firstIdx);
}

describe('audio-speed-pitch-changer DSP', () => {
  it('converts semitones, cents, and pitch ratios accurately', () => {
    assert.ok(Math.abs(semitoneToRatio(0) - 1.0) < 1e-12);
    assert.ok(Math.abs(semitoneToRatio(12) - 2.0) < 1e-12);
    assert.ok(Math.abs(semitoneToRatio(-12) - 0.5) < 1e-12);
    assert.ok(Math.abs(semitoneToRatio(7) - 1.4983070768766815) < 1e-9);
    assert.ok(Math.abs(ratioToSemitones(1.25) - 3.863137138648348) < 1e-9);
    assert.ok(Math.abs(ratioToSemitones(2.0) - 12.0) < 1e-12);
    assert.equal(semitoneToCents(-5), -500);
    assert.equal(semitoneToCents(4), 400);

    const strip = buildSemitoneReferenceStrip();
    assert.equal(strip.length, 25);
    assert.equal(strip[0].semitone, -12);
    assert.ok(Math.abs(strip[0].ratio - 0.5) < 1e-12);
    assert.equal(strip[12].semitone, 0);
    assert.equal(strip[12].ratio, 1);
    assert.equal(strip[24].semitone, 12);
    assert.ok(Math.abs(strip[24].ratio - 2.0) < 1e-12);
  });

  it('validates config bounds strictly', () => {
    const def = createDefaultConfig();
    assert.deepEqual(validateConfig(def), { ok: true });

    assert.deepEqual(validateConfig({ ...def, speed: 0.49 }), { ok: false, error: 'invalid_speed' });
    assert.deepEqual(validateConfig({ ...def, speed: 2.01 }), { ok: false, error: 'invalid_speed' });
    assert.deepEqual(validateConfig({ ...def, tempo: 0.3 }), { ok: false, error: 'invalid_tempo' });
    assert.deepEqual(validateConfig({ ...def, tempo: 2.5 }), { ok: false, error: 'invalid_tempo' });
    assert.deepEqual(validateConfig({ ...def, semitones: -13 }), { ok: false, error: 'invalid_semitones' });
    assert.deepEqual(validateConfig({ ...def, semitones: 12.5 }), { ok: false, error: 'invalid_semitones' });
    assert.deepEqual(validateConfig({ ...def, grainMs: 20 }), { ok: false, error: 'invalid_grain_ms' });
    assert.deepEqual(validateConfig({ ...def, grainMs: 90 }), { ok: false, error: 'invalid_grain_ms' });
    assert.deepEqual(validateConfig({ ...def, bitDepth: 32 as 16 }), {
      ok: false,
      error: 'invalid_bit_depth',
    });
    assert.deepEqual(validateConfig({ ...def, mode: 'unknown' as 'linked' }), {
      ok: false,
      error: 'invalid_mode',
    });
    assert.deepEqual(validateConfig({ ...def, speed: Number.NaN }), {
      ok: false,
      error: 'invalid_speed',
    });
  });

  it('applies all 7 musical presets accurately', () => {
    assert.equal(MUSICAL_PRESETS.length, 7);
    const base = createDefaultConfig();

    const half = applyPreset(base, 'halfTime');
    assert.equal(half.mode, 'linked');
    assert.equal(half.speed, 0.5);

    const nightcore = applyPreset(base, 'nightcore');
    assert.equal(nightcore.mode, 'independent');
    assert.equal(nightcore.tempo, 1.25);
    assert.equal(nightcore.semitones, 4);

    const podcast = applyPreset(base, 'podcastCrisp');
    assert.equal(podcast.mode, 'independent');
    assert.equal(podcast.tempo, 1.25);
    assert.equal(podcast.semitones, 0);

    const downStep = applyPreset(base, 'downWholeStep');
    assert.equal(downStep.tempo, 1.0);
    assert.equal(downStep.semitones, -2);

    const chipmunk = applyPreset(base, 'chipmunk');
    assert.equal(chipmunk.semitones, 7);

    const deepVoice = applyPreset(base, 'deepVoice');
    assert.equal(deepVoice.semitones, -5);

    const reset = applyPreset(nightcore, 'reset');
    assert.equal(reset.mode, 'linked');
    assert.equal(reset.speed, 1.0);
    assert.equal(reset.tempo, 1.0);
    assert.equal(reset.semitones, 0);
    assert.equal(reset.grainMs, DEFAULT_GRAIN_MS);
  });

  it('generates deterministic 4.0s stereo demo arpeggio track normalized to -3.0 dBFS', () => {
    const demoA = generateDemoArpeggioTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
    const demoB = generateDemoArpeggioTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
    assert.equal(demoA.sampleRate, 44100);
    assert.equal(demoA.channels.length, 2);
    assert.equal(demoA.channels[0].length, 176400);
    assert.equal(demoA.channels[1].length, 176400);
    assert.equal(demoA.channels[0][5000], demoB.channels[0][5000]);

    const identity = processSpeedPitchAudio(demoA.channels, demoA.sampleRate, createDefaultConfig());
    assert.equal(identity.outputFrameCount, 176400);
    assert.ok(Math.abs(identity.beforeMetrics.peakDbfs - -3.0) < 0.05);
    assert.equal(identity.beforeMetrics.clippedSamples, 0);
  });

  it('shifts pitch & speed together in Linked Tape Mode with exact duration & frequency', () => {
    const sr = 22050;
    const len = sr * 1; // 1.0s 440 Hz tone
    const tone = new Float32Array(len);
    for (let i = 0; i < len; i++) tone[i] = 0.7 * Math.sin((2 * Math.PI * 440 * i) / sr);

    const up = processSpeedPitchAudio([tone], sr, {
      ...createDefaultConfig(),
      mode: 'linked',
      speed: 2.0,
    });
    assert.equal(up.outputFrameCount, Math.round(len / 2));
    assert.ok(Math.abs(up.derived.semitones - 12.0) < 1e-6);
    assert.ok(Math.abs(estimateFrequencyHz(up.processedChannels[0], sr) - 880) < 1.5);

    const down = processSpeedPitchAudio([tone], sr, {
      ...createDefaultConfig(),
      mode: 'linked',
      speed: 0.5,
    });
    assert.equal(down.outputFrameCount, len * 2);
    assert.ok(Math.abs(down.derived.semitones - -12.0) < 1e-6);
    assert.ok(Math.abs(estimateFrequencyHz(down.processedChannels[0], sr) - 220) < 1.0);
  });

  it('stretches tempo independently while preserving pitch via WSOLA', () => {
    const sr = 22050;
    const len = sr * 1;
    const tone = new Float32Array(len);
    for (let i = 0; i < len; i++) tone[i] = 0.65 * Math.sin((2 * Math.PI * 440 * i) / sr);

    const faster = processSpeedPitchAudio([tone], sr, {
      ...createDefaultConfig(),
      mode: 'independent',
      tempo: 1.25,
      semitones: 0,
      grainMs: 40,
    });
    assert.equal(faster.outputFrameCount, Math.round(len / 1.25));
    const fastFreq = estimateFrequencyHz(faster.processedChannels[0], sr);
    assert.ok(Math.abs(fastFreq - 440) < 6, `Expected ~440 Hz at 1.25x, got ${fastFreq}`);

    const slower = wsolaTimeStretch([tone], sr, 1.5, 45);
    assert.equal(slower[0].length, Math.round(len * 1.5));
    const slowFreq = estimateFrequencyHz(slower[0], sr);
    assert.ok(Math.abs(slowFreq - 440) < 6, `Expected ~440 Hz at 1.5x stretch, got ${slowFreq}`);
  });

  it('shifts pitch independently while preserving duration via WSOLA + cubic resampling', () => {
    const sr = 22050;
    const len = sr * 1;
    const tone = new Float32Array(len);
    for (let i = 0; i < len; i++) tone[i] = 0.65 * Math.sin((2 * Math.PI * 440 * i) / sr);

    const up5th = processSpeedPitchAudio([tone], sr, {
      ...createDefaultConfig(),
      mode: 'independent',
      tempo: 1.0,
      semitones: 7,
      grainMs: 40,
    });
    assert.equal(up5th.outputFrameCount, len);
    const expectedUp = 440 * semitoneToRatio(7); // ~659.255 Hz
    const actualUp = estimateFrequencyHz(up5th.processedChannels[0], sr);
    assert.ok(Math.abs(actualUp - expectedUp) < 10, `Expected ~${expectedUp.toFixed(1)} Hz, got ${actualUp.toFixed(1)}`);

    const down4th = processSpeedPitchAudio([tone], sr, {
      ...createDefaultConfig(),
      mode: 'independent',
      tempo: 1.0,
      semitones: -5,
      grainMs: 40,
    });
    assert.equal(down4th.outputFrameCount, len);
    const expectedDown = 440 * semitoneToRatio(-5); // ~329.628 Hz
    const actualDown = estimateFrequencyHz(down4th.processedChannels[0], sr);
    assert.ok(
      Math.abs(actualDown - expectedDown) < 8,
      `Expected ~${expectedDown.toFixed(1)} Hz, got ${actualDown.toFixed(1)}`,
    );
  });

  it('handles exact worked example for 4.0s demo track with Nightcore and Podcast Crisp presets', () => {
    const demo = generateDemoArpeggioTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);

    const nightcoreCfg = applyPreset(createDefaultConfig(), 'nightcore');
    const nightcoreOut = processSpeedPitchAudio(demo.channels, demo.sampleRate, nightcoreCfg);
    assert.equal(nightcoreOut.outputFrameCount, 141120); // 176400 / 1.25
    assert.ok(Math.abs(nightcoreOut.derived.outputDurationSec - 3.2) < 1e-6);
    assert.ok(Math.abs(nightcoreOut.derived.pitchRatio - 1.259921) < 1e-5);
    assert.equal(nightcoreOut.derived.cents, 400);
    assert.equal(nightcoreOut.afterMetrics.clippedSamples, 0);

    const wav16 = encodeWavPcm(nightcoreOut.processedChannels, nightcoreOut.sampleRate, 16, true);
    const h16 = parseWavHeader(wav16);
    assert.equal(h16.audioFormat, 1);
    assert.equal(h16.numChannels, 2);
    assert.equal(h16.sampleRate, 44100);
    assert.equal(h16.bitsPerSample, 16);
    assert.equal(h16.totalBytes, 44 + 141120 * 2 * 2); // 564,524 bytes

    const wav24 = encodeWavPcm(nightcoreOut.processedChannels, nightcoreOut.sampleRate, 24, false);
    const h24 = parseWavHeader(wav24);
    assert.equal(h24.bitsPerSample, 24);
    assert.equal(h24.totalBytes, 44 + 141120 * 2 * 3); // 846,764 bytes

    const derivedHalf = deriveShiftParams(applyPreset(createDefaultConfig(), 'halfTime'), 4.0);
    assert.equal(derivedHalf.outputDurationSec, 8.0);
    assert.equal(derivedHalf.semitones, -12);
    assert.equal(derivedHalf.speedPercent, 50);

    // Format helper sanity
    assert.equal(formatDurationSec(3.2), '0:03.20');
    assert.equal(formatDurationSec(65.5), '1:05.50');
  });

  it('rejects empty buffers and malformed WAV headers', () => {
    assert.throws(() => processSpeedPitchAudio([], 44100, createDefaultConfig()));
    assert.equal(resampleCubic([new Float32Array(0)], 1.0)[0].length, 0);
    assert.throws(() => encodeWavPcm([], 44100, 16));
    assert.throws(() => parseWavHeader(new Uint8Array(10)));
    const bad = new Uint8Array(44);
    assert.throws(() => parseWavHeader(bad));
  });

  it('prevents clipping via automatic headroom safety attenuation on hot signals', () => {
    const sr = 22050;
    const len = 4096;
    const hot = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      hot[i] = i % 2 === 0 ? 1.0 : -1.0;
    }
    const out = processSpeedPitchAudio([hot], sr, {
      ...createDefaultConfig(),
      mode: 'linked',
      speed: 1.37,
    });
    assert.equal(out.afterMetrics.clippedSamples, 0);
    assert.ok(out.afterMetrics.peakLinear <= 0.9991);
    assert.ok(out.appliedSafetyGainDb <= 0);
  });

  it('matches exact worked-example metrics from localization copy', () => {
    const demo = generateDemoArpeggioTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
    const base = processSpeedPitchAudio(demo.channels, demo.sampleRate, createDefaultConfig());
    const nightcore = processSpeedPitchAudio(
      demo.channels,
      demo.sampleRate,
      applyPreset(createDefaultConfig(), 'nightcore'),
    );
    const wav16 = encodeWavPcm(nightcore.processedChannels, nightcore.sampleRate, 16, true);
    const wav24 = encodeWavPcm(nightcore.processedChannels, nightcore.sampleRate, 24, false);

    assert.equal(base.beforeMetrics.frameCount, 176400);
    assert.equal(base.beforeMetrics.peakDbfs.toFixed(2), '-3.00');
    assert.equal(base.beforeMetrics.rmsDbfs.toFixed(2), '-14.77');

    assert.equal(nightcore.outputFrameCount, 141120);
    assert.equal(nightcore.derived.outputDurationSec.toFixed(2), '3.20');
    assert.equal(nightcore.derived.pitchRatio.toFixed(4), '1.2599');
    assert.equal(nightcore.afterMetrics.peakDbfs.toFixed(2), '-3.00');
    assert.equal(nightcore.afterMetrics.rmsDbfs.toFixed(2), '-14.78');
    assert.equal(nightcore.afterMetrics.clippedSamples, 0);
    assert.equal(wav16.byteLength, 564524);
    assert.equal(wav24.byteLength, 846764);
  });
});
