import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_DURATION_SEC,
  DEMO_SAMPLE_RATE,
  applyRaisedCosineMicroFade,
  applyTransformMode,
  computeAudioMetrics,
  createDefaultConfig,
  dbToLinear,
  encodeWavPcm,
  formatDurationSec,
  generateDemoChimeArpeggio,
  linearToDb,
  parseWavHeader,
  processReverseAudio,
  resampleChannelLinear,
  reverseChannel,
  swapStereoChannels,
  validateReverseConfig,
  type ReverseConfig,
} from '../src/apps/reverse-audio-clip-generator/reverseDsp.ts';

test('demo chime arpeggio generates exact 3.5s stereo track normalized to -2.5 dBFS', () => {
  const demo = generateDemoChimeArpeggio(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
  assert.equal(demo.sampleRate, 44100);
  assert.equal(demo.channels.length, 2);
  assert.equal(demo.channels[0].length, 154350);
  assert.equal(demo.channels[1].length, 154350);

  const metrics = computeAudioMetrics(demo.channels, demo.sampleRate);
  assert.ok(Math.abs(metrics.durationSec - 3.5) < 1e-6);
  assert.ok(Math.abs(metrics.peakDb - -2.5) < 0.02);
  assert.equal(metrics.clippedSamples, 0);

  // Asymmetric panning: early C4 note is stronger on Left than Right
  const earlySliceL = demo.channels[0].subarray(3000, 6000);
  const earlySliceR = demo.channels[1].subarray(3000, 6000);
  let energyL = 0;
  let energyR = 0;
  for (let i = 0; i < earlySliceL.length; i++) {
    energyL += earlySliceL[i] * earlySliceL[i];
    energyR += earlySliceR[i] * earlySliceR[i];
  }
  assert.ok(energyL > energyR * 4, 'Expected early demo note to pan strongly left');
});

test('reverseChannel is exact involution', () => {
  const src = new Float32Array([0.1, -0.4, 0.75, 0.0, -0.9, 0.3]);
  const rev = reverseChannel(src);
  assert.deepEqual(Array.from(rev), Array.from(new Float32Array([0.3, -0.9, 0.0, 0.75, -0.4, 0.1])));
  const back = reverseChannel(rev);
  assert.deepEqual(Array.from(back), Array.from(src));
});

test('applyTransformMode handles reverse, pingPong, and reversePong with continuous seams', () => {
  const left = new Float32Array([0.1, 0.4, 0.9, 0.2]);
  const right = new Float32Array([-0.2, 0.3, -0.5, 0.8]);

  const rev = applyTransformMode([left, right], 'reverse');
  assert.equal(rev[0].length, 4);
  assert.deepEqual(Array.from(rev[0]), Array.from(new Float32Array([0.2, 0.9, 0.4, 0.1])));
  assert.deepEqual(Array.from(rev[1]), Array.from(new Float32Array([0.8, -0.5, 0.3, -0.2])));

  const pp = applyTransformMode([left, right], 'pingPong');
  assert.equal(pp[0].length, 8);
  assert.deepEqual(
    Array.from(pp[0]),
    Array.from(new Float32Array([0.1, 0.4, 0.9, 0.2, 0.2, 0.9, 0.4, 0.1])),
  );
  assert.equal(pp[0][3], pp[0][4], 'Ping-Pong mirror seam must be continuous');

  const rp = applyTransformMode([left, right], 'reversePong');
  assert.equal(rp[0].length, 8);
  assert.deepEqual(
    Array.from(rp[0]),
    Array.from(new Float32Array([0.2, 0.9, 0.4, 0.1, 0.1, 0.4, 0.9, 0.2])),
  );
  assert.equal(rp[0][3], rp[0][4], 'Reverse-Pong mirror seam must be continuous');
});

test('resampleChannelLinear handles 0.5x, 1.0x, 1.25x, and 2.0x accurately', () => {
  const ramp = new Float32Array([0, 0.25, 0.5, 0.75, 1.0]);

  const same = resampleChannelLinear(ramp, 1.0);
  assert.deepEqual(Array.from(same), Array.from(ramp));

  const half = resampleChannelLinear(ramp, 0.5);
  assert.equal(half.length, 10);
  assert.ok(Math.abs(half[0] - 0) < 1e-6);
  assert.ok(Math.abs(half[1] - 0.125) < 1e-6);
  assert.ok(Math.abs(half[2] - 0.25) < 1e-6);

  const double = resampleChannelLinear(ramp, 2.0);
  assert.equal(double.length, 3);
  assert.ok(Math.abs(double[0] - 0) < 1e-6);
  assert.ok(Math.abs(double[1] - 0.5) < 1e-6);
  assert.ok(Math.abs(double[2] - 1.0) < 1e-6);

  const signal = new Float32Array(1000);
  const res125 = resampleChannelLinear(signal, 1.25);
  assert.equal(res125.length, 800);
});

test('applyRaisedCosineMicroFade anchors both endpoints at 0 and caps at half length', () => {
  const ch = new Float32Array(100).fill(1.0);
  const fadeFrames = applyRaisedCosineMicroFade([ch], 1000, 10);
  assert.equal(fadeFrames, 10);
  assert.equal(ch[0], 0);
  assert.equal(ch[99], 0);
  assert.ok(Math.abs(ch[9] - 1.0) < 1e-6);
  assert.ok(Math.abs(ch[90] - 1.0) < 1e-6);
  assert.ok(Math.abs(ch[50] - 1.0) < 1e-6);

  // Oversized fade caps at floor(length / 2)
  const shortCh = new Float32Array(20).fill(0.5);
  const capped = applyRaisedCosineMicroFade([shortCh], 1000, 500);
  assert.equal(capped, 10);
  assert.equal(shortCh[0], 0);
  assert.equal(shortCh[19], 0);

  // 0 ms micro-fade leaves audio untouched
  const dry = new Float32Array([0.4, 0.5, 0.6]);
  assert.equal(applyRaisedCosineMicroFade([dry], 1000, 0), 0);
  assert.ok(Math.abs(dry[0] - 0.4) < 1e-6);
  assert.ok(Math.abs(dry[2] - 0.6) < 1e-6);
});

test('swapStereoChannels flips L/R and safely copies mono', () => {
  const l = new Float32Array([1, 2]);
  const r = new Float32Array([3, 4]);
  const swapped = swapStereoChannels([l, r]);
  assert.deepEqual(Array.from(swapped[0]), [3, 4]);
  assert.deepEqual(Array.from(swapped[1]), [1, 2]);

  const mono = new Float32Array([5, 6]);
  const monoOut = swapStereoChannels([mono]);
  assert.equal(monoOut.length, 1);
  assert.deepEqual(Array.from(monoOut[0]), [5, 6]);
});

test('validateReverseConfig reports all invalid boundary cases', () => {
  const base = createDefaultConfig(3.5);
  assert.equal(validateReverseConfig(base, 3.5).ok, true);

  const badTrim: ReverseConfig = { ...base, trimStartSec: 2.5, trimEndSec: 1.0 };
  assert.deepEqual(validateReverseConfig(badTrim, 3.5).errors, ['invalid_trim_range']);

  const tooShort: ReverseConfig = { ...base, trimStartSec: 1.0, trimEndSec: 1.02 };
  assert.deepEqual(validateReverseConfig(tooShort, 3.5).errors, ['trim_too_short']);

  const badSpeed: ReverseConfig = { ...base, speed: 3.0 };
  assert.deepEqual(validateReverseConfig(badSpeed, 3.5).errors, ['invalid_speed']);

  const badFade: ReverseConfig = { ...base, microFadeMs: 750 };
  assert.deepEqual(validateReverseConfig(badFade, 3.5).errors, ['invalid_micro_fade']);

  const badNorm: ReverseConfig = { ...base, normalizeTargetDb: 2.0 };
  assert.deepEqual(validateReverseConfig(badNorm, 3.5).errors, ['invalid_normalize_target']);

  const badMode = { ...base, mode: 'warp' } as unknown as ReverseConfig;
  assert.deepEqual(validateReverseConfig(badMode, 3.5).errors, ['invalid_mode']);

  const badDepth = { ...base, bitDepth: 32 } as unknown as ReverseConfig;
  assert.deepEqual(validateReverseConfig(badDepth, 3.5).errors, ['invalid_bit_depth']);
});

test('worked example metrics match documented EN/VI values exactly', () => {
  const demo = generateDemoChimeArpeggio(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
  const cfg = createDefaultConfig(demo.durationSec);

  const rev = processReverseAudio(demo.channels, demo.sampleRate, cfg);
  assert.equal(rev.afterMetrics.frameCount, 154350);
  assert.equal(rev.afterMetrics.durationSec.toFixed(2), '3.50');
  assert.equal(rev.afterMetrics.peakDb.toFixed(2), '-2.50');
  assert.equal(rev.beforeMetrics.rmsDb.toFixed(2), '-15.59');
  assert.equal(rev.afterMetrics.rmsDb.toFixed(2), '-15.59');
  assert.equal(rev.afterMetrics.crestDb.toFixed(2), '13.09');
  assert.equal(rev.appliedFadeFrames, 529);
  assert.equal((rev.sourcePeakPositionRatio * 100).toFixed(1), '63.3');
  assert.equal((rev.outputPeakPositionRatio * 100).toFixed(1), '36.7');

  const wav16 = encodeWavPcm(rev.outputChannels, demo.sampleRate, 16, true);
  assert.equal(wav16.byteLength, 617444);
  const h16 = parseWavHeader(wav16);
  assert.equal(h16.valid, true);
  assert.equal(h16.channels, 2);
  assert.equal(h16.sampleRate, 44100);
  assert.equal(h16.bitDepth, 16);
  assert.equal(h16.frameCount, 154350);

  // Ping-Pong 1.25x with Peak Normalize (-1.0 dBFS) and 24-bit WAV
  const pp = processReverseAudio(demo.channels, demo.sampleRate, {
    ...cfg,
    mode: 'pingPong',
    speed: 1.25,
    normalizePeak: true,
    bitDepth: 24,
  });
  assert.equal(pp.afterMetrics.frameCount, 246960);
  assert.equal(pp.afterMetrics.durationSec.toFixed(2), '5.60');
  assert.equal(pp.afterMetrics.peakDb.toFixed(2), '-1.00');
  assert.equal(pp.appliedGainDb.toFixed(2), '1.50');
  assert.equal(pp.afterMetrics.rmsDb.toFixed(2), '-14.10');
  assert.equal(pp.afterMetrics.clippedSamples, 0);

  const wav24 = encodeWavPcm(pp.outputChannels, demo.sampleRate, 24, false);
  assert.equal(wav24.byteLength, 1481804);
  const h24 = parseWavHeader(wav24);
  assert.equal(h24.valid, true);
  assert.equal(h24.bitDepth, 24);
  assert.equal(h24.frameCount, 246960);
});

test('16-bit TPDF dither encoding is deterministic and parseWavHeader rejects corrupted bytes', () => {
  const ch = new Float32Array([0, 0.25, -0.5, 0.75, -1.0]);
  const a = encodeWavPcm([ch], 48000, 16, true);
  const b = encodeWavPcm([ch], 48000, 16, true);
  assert.deepEqual(Array.from(a), Array.from(b));

  const truncated = a.subarray(0, 30);
  assert.equal(parseWavHeader(truncated).valid, false);

  const wrongMagic = new Uint8Array(a);
  wrongMagic[0] = 0x00;
  assert.equal(parseWavHeader(wrongMagic).valid, false);

  assert.equal(linearToDb(0), -120);
  assert.ok(Math.abs(dbToLinear(-6.0206) - 0.5) < 1e-3);
  assert.equal(formatDurationSec(65.5), '1:05.50');
});
