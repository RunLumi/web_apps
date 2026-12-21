import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SAMPLE_RATE,
  MAX_TRACKS,
  PEAK_NORMALIZE_TARGET_DB,
  computeAudioMetrics,
  createDefaultMergeConfig,
  dbToLinear,
  encodeWavPcm,
  equalPowerCrossfadeGains,
  formatDurationSec,
  generateDemoStems,
  linearToDb,
  mergeAudioTracks,
  moveTrack,
  parseWavHeader,
  resampleChannelLinear,
  reverseTrackList,
  unifyChannels,
  validateMergeConfig,
  type AudioTrackInput,
} from '../src/apps/audio-merger-joiner/mergeDsp.ts';

function makeConstTrack(
  id: string,
  value: number,
  frames: number,
  sampleRate = 44100,
  numChannels = 2,
  gainDb = 0,
  muted = false,
  fadeEdges = false,
): AudioTrackInput {
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    const arr = new Float32Array(frames);
    arr.fill(value);
    channels.push(arr);
  }
  return {
    id,
    name: id,
    kind: 'file',
    channels,
    sampleRate,
    gainDb,
    muted,
    fadeEdges,
    colorIndex: 0,
  };
}

test('demo stems generate 3 distinct stereo tracks totaling 6.00 s at 44.1 kHz', () => {
  const stems = generateDemoStems();
  assert.equal(stems.length, 3);
  assert.equal(stems[0].name, 'Intro Chime');
  assert.equal(stems[1].name, 'Warm Pad');
  assert.equal(stems[2].name, 'Outro Chord');

  const durations = stems.map((s) => s.channels[0].length / s.sampleRate);
  assert.ok(Math.abs(durations[0] - 1.8) < 1e-6);
  assert.ok(Math.abs(durations[1] - 2.4) < 1e-6);
  assert.ok(Math.abs(durations[2] - 1.8) < 1e-6);

  const sumDur = durations.reduce((acc, d) => acc + d, 0);
  assert.ok(Math.abs(sumDur - 6.0) < 1e-6);

  for (const stem of stems) {
    assert.equal(stem.channels.length, 2);
    assert.equal(stem.sampleRate, DEFAULT_SAMPLE_RATE);
    const metrics = computeAudioMetrics(stem.channels, stem.sampleRate);
    assert.ok(Math.abs(metrics.peakDbfs - -3.5) < 0.05, `Expected peak near -3.5 dBFS, got ${metrics.peakDbfs}`);
  }
});

test('equal-power crossfade maintains constant energy cos^2 + sin^2 = 1', () => {
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const { outGain, inGain } = equalPowerCrossfadeGains(u);
    const power = outGain * outGain + inGain * inGain;
    assert.ok(Math.abs(power - 1.0) < 1e-12);
  }
  const start = equalPowerCrossfadeGains(0);
  assert.ok(Math.abs(start.outGain - 1) < 1e-12);
  assert.ok(Math.abs(start.inGain - 0) < 1e-12);

  const mid = equalPowerCrossfadeGains(0.5);
  assert.ok(Math.abs(mid.outGain - Math.SQRT1_2) < 1e-12);
  assert.ok(Math.abs(mid.inGain - Math.SQRT1_2) < 1e-12);

  const end = equalPowerCrossfadeGains(1);
  assert.ok(Math.abs(end.outGain - 0) < 1e-12);
  assert.ok(Math.abs(end.inGain - 1) < 1e-12);
});

test('gap mode concatenates tracks with exact silence padding', () => {
  const t1 = makeConstTrack('a', 0.4, 1000, 1000, 2);
  const t2 = makeConstTrack('b', -0.3, 1000, 1000, 2);
  const config = {
    ...createDefaultMergeConfig(),
    transitionMode: 'gap' as const,
    gapSec: 0.5,
    outputSampleRate: 44100 as const,
  };
  // Use matching 44100 Hz for exact integer frame verification
  const a = makeConstTrack('a', 0.4, 44100, 44100, 2);
  const b = makeConstTrack('b', -0.3, 44100, 44100, 2);
  assert.ok(t1.id !== t2.id);

  const result = mergeAudioTracks([a, b], config);
  assert.equal(result.totalFrames, 44100 + 22050 + 44100);
  assert.ok(Math.abs(result.totalDurationSec - 2.5) < 1e-6);
  assert.equal(result.gaps.length, 1);
  assert.equal(result.overlaps.length, 0);
  assert.equal(result.gaps[0].startFrame, 44100);
  assert.equal(result.gaps[0].endFrame, 66150);

  // Verify exact silence inside gap
  assert.equal(result.mergedChannels[0][50000], 0);
  assert.equal(result.mergedChannels[1][60000], 0);
  assert.ok(Math.abs(result.mergedChannels[0][1000] - 0.4) < 1e-6);
  assert.ok(Math.abs(result.mergedChannels[0][70000] - -0.3) < 1e-6);
});

test('crossfade mode overlaps adjacent tracks and clamps when clips are shorter than crossfade', () => {
  const a = makeConstTrack('a', 0.5, 44100, 44100, 2);
  const b = makeConstTrack('b', 0.5, 22050, 44100, 2); // 0.5s clip shorter than 1.0s crossfade
  const config = {
    ...createDefaultMergeConfig(),
    transitionMode: 'crossfade' as const,
    crossfadeSec: 1.0,
    outputSampleRate: 44100 as const,
  };
  const result = mergeAudioTracks([a, b], config);
  assert.equal(result.overlaps.length, 1);
  assert.equal(result.overlaps[0].clamped, true);
  assert.equal(result.overlaps[0].endFrame - result.overlaps[0].startFrame, 22050);
  assert.equal(result.totalFrames, 44100); // second track completely overlaps tail of first
});

test('linear resampling converts 48 kHz track cleanly to 44.1 kHz and vice versa', () => {
  const srcLen = 48000;
  const src = new Float32Array(srcLen);
  for (let i = 0; i < srcLen; i++) {
    src[i] = Math.sin((2 * Math.PI * 440 * i) / 48000);
  }
  const downsampled = resampleChannelLinear(src, 48000, 44100);
  assert.equal(downsampled.length, 44100);
  assert.ok(Math.abs(downsampled[0] - src[0]) < 1e-6);

  const same = resampleChannelLinear(src, 48000, 48000);
  assert.equal(same.length, 48000);
  assert.notEqual(same, src); // returns copy

  // Merge mixed sample rates (44.1 kHz + 48 kHz -> 48 kHz output)
  const t1 = makeConstTrack('s44', 0.25, 44100, 44100, 1);
  const t2 = makeConstTrack('s48', 0.25, 48000, 48000, 2);
  const result = mergeAudioTracks([t1, t2], {
    ...createDefaultMergeConfig(),
    transitionMode: 'gap',
    gapSec: 0,
    outputSampleRate: 48000,
    channelMode: 'stereo',
  });
  assert.equal(result.resampledTrackCount, 1);
  assert.equal(result.channelCount, 2);
  assert.equal(result.totalFrames, 96000);
  assert.ok(Math.abs(result.totalDurationSec - 2.0) < 1e-6);
});

test('unifyChannels handles mono upmix, stereo downmix, and multi-channel fold-down', () => {
  const mono = [new Float32Array([0.5, -0.5])];
  const stereoFromMono = unifyChannels(mono, 'stereo');
  assert.equal(stereoFromMono.length, 2);
  assert.equal(stereoFromMono[0][0], 0.5);
  assert.equal(stereoFromMono[1][0], 0.5);

  const stereo = [new Float32Array([0.6, -0.2]), new Float32Array([0.2, 0.6])];
  const monoFromStereo = unifyChannels(stereo, 'mono');
  assert.equal(monoFromStereo.length, 1);
  assert.ok(Math.abs(monoFromStereo[0][0] - 0.4) < 1e-6);
  assert.ok(Math.abs(monoFromStereo[0][1] - 0.2) < 1e-6);

  const quad = [
    new Float32Array([1.0]),
    new Float32Array([0.0]),
    new Float32Array([0.5]),
    new Float32Array([0.5]),
  ];
  const folded = unifyChannels(quad, 'stereo');
  assert.equal(folded.length, 2);
  assert.ok(folded[0][0] > folded[1][0]);
});

test('per-track gain trim, mute, reorder, and reverse work deterministically', () => {
  const stems = generateDemoStems();
  const moved = moveTrack(stems, 0, 'down');
  assert.equal(moved[0].id, 'demo-warm-pad');
  assert.equal(moved[1].id, 'demo-intro-chime');
  assert.equal(moved[2].id, 'demo-outro-chord');

  const unchanged = moveTrack(stems, 0, 'up');
  assert.equal(unchanged[0].id, 'demo-intro-chime');

  const reversed = reverseTrackList(stems);
  assert.equal(reversed[0].id, 'demo-outro-chord');
  assert.equal(reversed[2].id, 'demo-intro-chime');

  // Gain trim +6 dB doubles amplitude
  const boosted = makeConstTrack('g', 0.25, 4410, 44100, 1, 6.0206);
  const resBoost = mergeAudioTracks([boosted], {
    ...createDefaultMergeConfig(),
    channelMode: 'mono',
  });
  assert.ok(Math.abs(resBoost.mergedChannels[0][100] - 0.5) < 0.002);

  // Muted track excluded from mix
  const mutedTrack = makeConstTrack('m', 0.9, 44100, 44100, 2, 0, true);
  const activeTrack = makeConstTrack('a', 0.2, 44100, 44100, 2, 0, false);
  const resMuted = mergeAudioTracks([mutedTrack, activeTrack], createDefaultMergeConfig());
  assert.equal(resMuted.activeTrackCount, 1);
  assert.equal(resMuted.mutedTrackCount, 1);
  assert.equal(resMuted.totalFrames, 44100);
});

test('worked example: default 3 demo stems with 0.6s crossfade, normalize, and 16/24-bit WAV headers', () => {
  const stems = generateDemoStems();
  const cfgNoNorm = createDefaultMergeConfig();
  const merged = mergeAudioTracks(stems, cfgNoNorm);

  // 1.8 + 2.4 + 1.8 - 2 * 0.6 = 4.80 s = 211,680 frames @ 44.1 kHz
  assert.equal(merged.totalFrames, 211680);
  assert.ok(Math.abs(merged.totalDurationSec - 4.8) < 1e-6);
  assert.equal(merged.overlaps.length, 2);
  assert.equal(merged.afterMetrics.clippedSamples, 0);

  const wav16 = encodeWavPcm(merged.mergedChannels, merged.sampleRate, 16, true);
  const h16 = parseWavHeader(wav16);
  assert.equal(h16.audioFormat, 1);
  assert.equal(h16.numChannels, 2);
  assert.equal(h16.sampleRate, 44100);
  assert.equal(h16.bitsPerSample, 16);
  assert.equal(h16.dataBytes, 211680 * 2 * 2);
  assert.equal(h16.totalBytes, 44 + 211680 * 4);

  const mergedNorm = mergeAudioTracks(stems, {
    ...cfgNoNorm,
    normalizeEnabled: true,
    normalizeTargetDb: PEAK_NORMALIZE_TARGET_DB,
    bitDepth: 24,
  });
  assert.ok(Math.abs(mergedNorm.afterMetrics.peakDbfs - -1.0) < 0.01);
  assert.equal(mergedNorm.afterMetrics.clippedSamples, 0);

  const wav24 = encodeWavPcm(mergedNorm.mergedChannels, mergedNorm.sampleRate, 24, false);
  const h24 = parseWavHeader(wav24);
  assert.equal(h24.bitsPerSample, 24);
  assert.equal(h24.totalBytes, 44 + 211680 * 6);

  // Gap mode 0.5 s: 1.8 + 0.5 + 2.4 + 0.5 + 1.8 = 7.00 s = 308,700 frames
  const mergedGap = mergeAudioTracks(stems, {
    ...cfgNoNorm,
    transitionMode: 'gap',
    gapSec: 0.5,
  });
  assert.equal(mergedGap.totalFrames, 308700);
  assert.ok(Math.abs(mergedGap.totalDurationSec - 7.0) < 1e-6);

  // Log metrics so we can copy exact independently verified numbers into locales
  console.log('VERIFIED_METRICS', JSON.stringify({
    crossfadeFrames: merged.totalFrames,
    crossfadeDurationSec: merged.totalDurationSec,
    peakBeforeNormDbfs: Number(merged.beforeMetrics.peakDbfs.toFixed(2)),
    rmsBeforeNormDbfs: Number(merged.beforeMetrics.rmsDbfs.toFixed(2)),
    appliedGainDb: Number(mergedNorm.appliedGainDb.toFixed(2)),
    peakAfterNormDbfs: Number(mergedNorm.afterMetrics.peakDbfs.toFixed(2)),
    rmsAfterNormDbfs: Number(mergedNorm.afterMetrics.rmsDbfs.toFixed(2)),
    wav16Bytes: h16.totalBytes,
    wav24Bytes: h24.totalBytes,
    gapFrames: mergedGap.totalFrames,
    gapWav16Bytes: 44 + mergedGap.totalFrames * 4,
  }));
});

test('validateMergeConfig catches invalid bounds, empty list, all muted, and too many tracks', () => {
  const baseCfg = createDefaultMergeConfig();
  assert.deepEqual(validateMergeConfig([], baseCfg), { ok: false, error: 'no_tracks' });

  const oneMuted = [makeConstTrack('a', 0.2, 1000, 44100, 2, 0, true)];
  assert.deepEqual(validateMergeConfig(oneMuted, baseCfg), { ok: false, error: 'all_muted' });

  const valid = [makeConstTrack('a', 0.2, 1000)];
  assert.deepEqual(validateMergeConfig(valid, { ...baseCfg, gapSec: -0.1 }), { ok: false, error: 'invalid_gap' });
  assert.deepEqual(validateMergeConfig(valid, { ...baseCfg, gapSec: 5.5 }), { ok: false, error: 'invalid_gap' });
  assert.deepEqual(validateMergeConfig(valid, { ...baseCfg, crossfadeSec: 3.5 }), { ok: false, error: 'invalid_crossfade' });
  assert.deepEqual(validateMergeConfig(valid, { ...baseCfg, outputSampleRate: 22050 as 44100 }), { ok: false, error: 'invalid_sample_rate' });
  assert.deepEqual(validateMergeConfig(valid, { ...baseCfg, bitDepth: 32 as 16 }), { ok: false, error: 'invalid_bit_depth' });

  const badGain = [makeConstTrack('a', 0.2, 1000, 44100, 2, 15)];
  assert.deepEqual(validateMergeConfig(badGain, baseCfg), { ok: false, error: 'invalid_track_gain' });

  const tooMany: AudioTrackInput[] = Array.from({ length: MAX_TRACKS + 1 }, (_, i) =>
    makeConstTrack(`t-${i}`, 0.1, 100),
  );
  assert.deepEqual(validateMergeConfig(tooMany, baseCfg), { ok: false, error: 'too_many_tracks' });

  // Format and dB helper sanity
  assert.equal(formatDurationSec(65.25), '1:05.25');
  assert.ok(Math.abs(linearToDb(dbToLinear(-6)) - -6) < 1e-6);
  assert.throws(() => parseWavHeader(new Uint8Array(10)));
});
