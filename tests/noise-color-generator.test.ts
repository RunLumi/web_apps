import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_SAMPLE_RATE,
  DEFAULT_TARGET_RMS,
  NOISE_COLORS,
  SOFT_LIMITER_CEILING,
  applyBiquadHighPass,
  applyBiquadLowPass,
  applySeamlessLoopCrossfade,
  buildNoiseColorTable,
  buildNoiseWav,
  buildSpectrumChartPoints,
  clampDriftPct,
  clampFilterPair,
  clampHighPassHz,
  clampLowPassHz,
  clampStereoWidthPct,
  clampVolumePct,
  computeFadeOutGain,
  computeFilterMagnitudeDb,
  computeMixSpectrumDb,
  computePeak,
  computeRms,
  computeStereoWavByteLength,
  computeTheoreticalSlopeDb,
  createMulberry32,
  encodeStereoWav16,
  formatNoiseWavFilename,
  formatTimerClock,
  generateNoiseChannel,
  mixNoiseStereo,
  pointsToSvgPath,
  safeSoftLimit,
} from '../src/apps/noise-color-generator/noise.ts';

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let text = '';
  for (let i = 0; i < length; i++) {
    text += String.fromCharCode(bytes[offset + i]);
  }
  return text;
}

test('deterministic PRNG produces identical sequences for identical seeds', () => {
  const a = createMulberry32(42);
  const b = createMulberry32(42);
  const c = createMulberry32(99);
  for (let i = 0; i < 16; i++) {
    const va = a();
    const vb = b();
    assert.equal(va, vb);
    assert.ok(va >= 0 && va < 1);
  }
  assert.notEqual(createMulberry32(42)(), c());
});

test('all five noise color generators are DC-removed, RMS-normalized, and soft-limited', () => {
  for (const color of NOISE_COLORS) {
    const buf = generateNoiseChannel(color, 16384, 777, DEFAULT_TARGET_RMS);
    assert.equal(buf.length, 16384);

    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      sum += buf[i];
    }
    const mean = sum / buf.length;
    assert.ok(Math.abs(mean) < 0.015, `${color} mean too large: ${mean}`);

    const rms = computeRms(buf);
    assert.ok(rms > 0.14 && rms < 0.28, `${color} RMS out of range: ${rms}`);

    const peak = computePeak(buf);
    assert.ok(peak <= SOFT_LIMITER_CEILING + 1e-6, `${color} peak exceeded limiter: ${peak}`);
  }
});

test('brown noise has lower high-frequency delta energy than white and violet noise', () => {
  const meanAbsDiff = (buf: Float32Array): number => {
    let total = 0;
    for (let i = 1; i < buf.length; i++) {
      total += Math.abs(buf[i] - buf[i - 1]);
    }
    return total / (buf.length - 1);
  };

  const brown = generateNoiseChannel('brown', 16384, 100);
  const pink = generateNoiseChannel('pink', 16384, 100);
  const white = generateNoiseChannel('white', 16384, 100);
  const blue = generateNoiseChannel('blue', 16384, 100);
  const violet = generateNoiseChannel('violet', 16384, 100);

  const dBrown = meanAbsDiff(brown);
  const dPink = meanAbsDiff(pink);
  const dWhite = meanAbsDiff(white);
  const dBlue = meanAbsDiff(blue);
  const dViolet = meanAbsDiff(violet);

  assert.ok(dBrown < dPink, `expected brown (${dBrown}) < pink (${dPink})`);
  assert.ok(dPink < dWhite, `expected pink (${dPink}) < white (${dWhite})`);
  assert.ok(dWhite < dBlue, `expected white (${dWhite}) < blue (${dBlue})`);
  assert.ok(dBlue < dViolet, `expected blue (${dBlue}) < violet (${dViolet})`);
});

test('exact worked example spectral slope values at 250 Hz, 1 kHz, and 4 kHz', () => {
  const rows = buildNoiseColorTable();
  const byColor = new Map(rows.map((r) => [r.color, r]));

  const brown = byColor.get('brown');
  assert.ok(brown);
  assert.equal(brown.slopeDbPerOct, -6);
  assert.equal(brown.dbAt250Hz, 12);
  assert.equal(brown.dbAt1kHz, 0);
  assert.equal(brown.dbAt4kHz, -12);

  const pink = byColor.get('pink');
  assert.ok(pink);
  assert.equal(pink.slopeDbPerOct, -3);
  assert.equal(pink.dbAt250Hz, 6);
  assert.equal(pink.dbAt1kHz, 0);
  assert.equal(pink.dbAt4kHz, -6);

  const white = byColor.get('white');
  assert.ok(white);
  assert.equal(white.slopeDbPerOct, 0);
  assert.equal(white.dbAt250Hz, 0);
  assert.equal(white.dbAt1kHz, 0);
  assert.equal(white.dbAt4kHz, 0);

  const blue = byColor.get('blue');
  assert.ok(blue);
  assert.equal(blue.dbAt250Hz, -6);
  assert.equal(blue.dbAt4kHz, 6);

  const violet = byColor.get('violet');
  assert.ok(violet);
  assert.equal(violet.dbAt250Hz, -12);
  assert.equal(violet.dbAt4kHz, 12);

  // Also verify single octave step directly
  assert.equal(computeTheoreticalSlopeDb('pink', 2000, 1000), -3);
  assert.equal(computeTheoreticalSlopeDb('brown', 500, 1000), 6);
});

test('mix spectrum returns exact slope when only one layer is active and handles zero mix', () => {
  const onlyPink = computeMixSpectrumDb({ white: 0, pink: 100, brown: 0 }, 250, 1000);
  assert.ok(Math.abs(onlyPink - 6) < 1e-6);

  const onlyBrown = computeMixSpectrumDb({ white: 0, pink: 0, brown: 80 }, 4000, 1000);
  assert.ok(Math.abs(onlyBrown + 12) < 1e-6);

  const silent = computeMixSpectrumDb({ white: 0, pink: 0, brown: 0 }, 1000, 1000);
  assert.equal(silent, -36);
});

test('seamless loop crossfade preserves continuous wrap boundary', () => {
  const loopFrames = 1000;
  const fadeFrames = 200;
  // Construct a smooth continuous ramp where extended[loopFrames - 1] flows smoothly into extended[loopFrames]
  const extended = new Float32Array(loopFrames + fadeFrames);
  for (let i = 0; i < extended.length; i++) {
    extended[i] = Math.sin((2 * Math.PI * i) / 500) * 0.5;
  }

  const looped = applySeamlessLoopCrossfade(extended, fadeFrames);
  assert.equal(looped.length, loopFrames);

  // Boundary step from last sample back to sample 0 must equal one smooth sine step (no click!)
  const wrapJump = Math.abs(looped[0] - looped[loopFrames - 1]);
  const expectedStep = Math.abs(extended[loopFrames] - extended[loopFrames - 1]);
  assert.ok(
    Math.abs(wrapJump - expectedStep) < 1e-5,
    `wrap jump ${wrapJump} did not match continuous step ${expectedStep}`,
  );
});

test('filter clamping enforces valid bounds and safe separation gap', () => {
  assert.equal(clampVolumePct(-20), 0);
  assert.equal(clampVolumePct(150), 100);
  assert.equal(clampVolumePct(Number.NaN), 0);

  assert.equal(clampLowPassHz(50), 120);
  assert.equal(clampLowPassHz(99999), 18000);
  assert.equal(clampHighPassHz(5), 20);
  assert.equal(clampHighPassHz(5000), 2000);
  assert.equal(clampStereoWidthPct(140), 100);
  assert.equal(clampDriftPct(-10), 0);

  const crossed = clampFilterPair(1500, 500);
  assert.ok(crossed.lowPassHz - crossed.highPassHz >= 80);

  // Butterword -3 dB cutoff checks
  const lpfAtCutoff = computeFilterMagnitudeDb(1000, 20, 1000);
  assert.ok(Math.abs(lpfAtCutoff + 3.0103) < 0.05, `expected ~-3 dB at LPF cutoff, got ${lpfAtCutoff}`);

  const hpfAtCutoff = computeFilterMagnitudeDb(200, 200, 18000);
  assert.ok(Math.abs(hpfAtCutoff + 3.0103) < 0.05, `expected ~-3 dB at HPF cutoff, got ${hpfAtCutoff}`);

  const passband = computeFilterMagnitudeDb(1000, 20, 18000);
  assert.equal(passband, 0);
});

test('biquad low-pass and high-pass filters attenuate out-of-band energy', () => {
  const white = generateNoiseChannel('white', 16384, 555);
  const lowPassed = applyBiquadLowPass(white, 400, DEFAULT_SAMPLE_RATE);
  const highPassed = applyBiquadHighPass(white, 4000, DEFAULT_SAMPLE_RATE);

  assert.ok(computeRms(lowPassed) < computeRms(white) * 0.5);
  assert.ok(computeRms(highPassed) < computeRms(white));
  assert.ok(Number.isFinite(safeSoftLimit(100)) && Math.abs(safeSoftLimit(100)) <= SOFT_LIMITER_CEILING);
});

test('stereo mixer supports 0% dual-mono width and decorrelated stereo width', () => {
  const monoRes = mixNoiseStereo({
    mode: 'mix',
    color: 'pink',
    mix: { white: 20, pink: 60, brown: 40 },
    sampleRate: 22050,
    frameCount: 4096,
    volumePct: 50,
    highPassHz: 20,
    lowPassHz: 18000,
    stereoWidthPct: 0,
    driftPct: 0,
    seed: 123,
  });
  if (!monoRes.ok) assert.fail(monoRes.error);

  let maxDiffMono = 0;
  for (let i = 0; i < monoRes.data.left.length; i++) {
    const diff = Math.abs(monoRes.data.left[i] - monoRes.data.right[i]);
    if (diff > maxDiffMono) maxDiffMono = diff;
  }
  assert.ok(maxDiffMono < 1e-6, `0% width should be dual mono, got maxDiff ${maxDiffMono}`);

  const wideRes = mixNoiseStereo({
    mode: 'mix',
    color: 'pink',
    mix: { white: 20, pink: 60, brown: 40 },
    sampleRate: 22050,
    frameCount: 4096,
    volumePct: 50,
    highPassHz: 20,
    lowPassHz: 18000,
    stereoWidthPct: 100,
    driftPct: 0,
    seed: 123,
  });
  if (!wideRes.ok) assert.fail(wideRes.error);

  let maxDiffWide = 0;
  for (let i = 0; i < wideRes.data.left.length; i++) {
    const diff = Math.abs(wideRes.data.left[i] - wideRes.data.right[i]);
    if (diff > maxDiffWide) maxDiffWide = diff;
  }
  assert.ok(maxDiffWide > 0.02, '100% width should produce decorrelated stereo');
});

test('RIFF/WAVE header and exact byte counts for 5s, 10s, and 30s seamless loops', () => {
  assert.equal(computeStereoWavByteLength(DEFAULT_SAMPLE_RATE * 5), 882044);
  assert.equal(computeStereoWavByteLength(DEFAULT_SAMPLE_RATE * 10), 1764044);
  assert.equal(computeStereoWavByteLength(DEFAULT_SAMPLE_RATE * 30), 5292044);

  const wavRes = buildNoiseWav({
    mode: 'single',
    color: 'brown',
    mix: { white: 0, pink: 0, brown: 100 },
    sampleRate: DEFAULT_SAMPLE_RATE,
    durationSec: 5,
    volumePct: 40,
    highPassHz: 25,
    lowPassHz: 2200,
    stereoWidthPct: 45,
    driftPct: 20,
    seed: 2026,
  });
  if (!wavRes.ok) assert.fail(wavRes.error);

  const bytes = wavRes.data.bytes;
  assert.equal(bytes.byteLength, 882044);
  assert.equal(wavRes.data.frameCount, 220500);
  assert.equal(readAscii(bytes, 0, 4), 'RIFF');
  assert.equal(readAscii(bytes, 8, 4), 'WAVE');
  assert.equal(readAscii(bytes, 12, 4), 'fmt ');
  assert.equal(readAscii(bytes, 36, 4), 'data');

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert.equal(view.getUint32(4, true), 882044 - 8);
  assert.equal(view.getUint32(16, true), 16); // PCM chunk size
  assert.equal(view.getUint16(20, true), 1); // PCM audio format
  assert.equal(view.getUint16(22, true), 2); // Stereo channels
  assert.equal(view.getUint32(24, true), DEFAULT_SAMPLE_RATE);
  assert.equal(view.getUint32(28, true), DEFAULT_SAMPLE_RATE * 4);
  assert.equal(view.getUint16(32, true), 4); // Block align
  assert.equal(view.getUint16(34, true), 16); // Bits per sample
  assert.equal(view.getUint32(40, true), 220500 * 4);
  assert.equal(formatNoiseWavFilename('mix', 'brown', 10), 'lumi-noise-custom-mix-10s-loop.wav');
  assert.equal(formatNoiseWavFilename('single', 'pink', 5), 'lumi-noise-pink-5s-loop.wav');
});

test('error handling rejects invalid buffers, sample rates, and WAV durations', () => {
  const mismatched = encodeStereoWav16(new Float32Array(10), new Float32Array(12), 44100);
  assert.equal(mismatched.ok, false);

  const empty = encodeStereoWav16(new Float32Array(0), new Float32Array(0), 44100);
  assert.equal(empty.ok, false);

  const badRate = mixNoiseStereo({
    mode: 'single',
    color: 'white',
    mix: { white: 100, pink: 0, brown: 0 },
    sampleRate: 1000,
    frameCount: 1024,
    volumePct: 50,
    highPassHz: 20,
    lowPassHz: 18000,
    stereoWidthPct: 0,
    driftPct: 0,
  });
  assert.equal(badRate.ok, false);

  const badDuration = buildNoiseWav({
    mode: 'single',
    color: 'white',
    mix: { white: 100, pink: 0, brown: 0 },
    durationSec: 7 as 5,
    volumePct: 50,
    highPassHz: 20,
    lowPassHz: 18000,
    stereoWidthPct: 0,
    driftPct: 0,
  });
  assert.equal(badDuration.ok, false);
});

test('sleep timer fade-out gain, clock formatting, and SVG spectrum curve generation', () => {
  assert.equal(computeFadeOutGain(60, 30), 1);
  assert.ok(Math.abs(computeFadeOutGain(15, 30) - 0.5) < 1e-12);
  assert.equal(computeFadeOutGain(0, 30), 0);

  assert.equal(formatTimerClock(0), '00:00');
  assert.equal(formatTimerClock(65), '01:05');
  assert.equal(formatTimerClock(3661), '1:01:01');

  const pts = buildSpectrumChartPoints({
    mode: 'single',
    color: 'brown',
    mix: { white: 0, pink: 0, brown: 100 },
    highPassHz: 40,
    lowPassHz: 2000,
    width: 540,
    height: 228,
    pointCount: 40,
  });
  assert.equal(pts.length, 40);
  assert.ok(pts[0].x < pts[pts.length - 1].x);

  const path = pointsToSvgPath(pts.map((p) => ({ x: p.x, y: p.yFiltered })));
  assert.ok(path.startsWith('M '));
  assert.ok(path.includes(' L '));
});
