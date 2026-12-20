import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BASS_PRESET_FREQS,
  CHIME_FREQ_CENTER_HZ,
  CHIME_FREQ_LEFT_HZ,
  CHIME_FREQ_RIGHT_HZ,
  DEFAULT_SAMPLE_RATE,
  DEFAULT_VOLUME_PCT,
  SWEEP_END_HZ,
  SWEEP_START_HZ,
  WAV_GAP_SEC,
  WAV_SEGMENT_SEC,
  buildBassReferenceTable,
  buildSineWavePath,
  buildStereoDiagnosticWav,
  channelModeToActiveChannel,
  channelModeToPan,
  clampBassHz,
  clampPan,
  clampVolumePct,
  computeBassZone,
  computeLogSweepFrequency,
  computeLogSweepProgress,
  computeStereoPanGains,
  computeStereoWavByteLength,
  computeWavelength,
  formatDiagnosticWavFilename,
  generatePinkNoiseBuffer,
  getChimeFrequency,
  getPingPongSide,
  isValidFrequency,
} from '../src/apps/speaker-stereo-bass-tester/audio-test.ts';

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(view.getUint8(offset + i));
  }
  return out;
}

test('defaults uphold safe 25% volume and requested presets', () => {
  assert.equal(DEFAULT_VOLUME_PCT, 25);
  assert.deepEqual(BASS_PRESET_FREQS, [20, 30, 40, 50, 60, 80, 100, 120]);
  assert.equal(SWEEP_START_HZ, 20);
  assert.equal(SWEEP_END_HZ, 200);
});

test('clamping and frequency validation handle edge cases safely', () => {
  assert.equal(clampVolumePct(-10), 0);
  assert.equal(clampVolumePct(150), 100);
  assert.equal(clampVolumePct(33.6), 34);
  assert.equal(clampVolumePct(Number.NaN), DEFAULT_VOLUME_PCT);

  assert.equal(clampBassHz(5), 20);
  assert.equal(clampBassHz(999), 250);
  assert.equal(clampBassHz(63.24), 63.2);
  assert.equal(clampBassHz(Number.POSITIVE_INFINITY), 60);

  assert.equal(clampPan(-2), -1);
  assert.equal(clampPan(2), 1);
  assert.equal(clampPan(Number.NaN), 0);

  assert.equal(isValidFrequency(20), true);
  assert.equal(isValidFrequency(20000), true);
  assert.equal(isValidFrequency(19.9), false);
  assert.equal(isValidFrequency(20001), false);
  assert.equal(isValidFrequency(Number.NaN), false);
});

test('computeStereoPanGains implements equal-power law and 180-degree inversion', () => {
  const hardLeft = computeStereoPanGains(-1, 'in_phase');
  assert.equal(hardLeft.left, 1);
  assert.equal(hardLeft.right, 0);

  const hardRightIn = computeStereoPanGains(1, 'in_phase');
  assert.equal(hardRightIn.left, 0);
  assert.equal(hardRightIn.right, 1);

  const hardRightOut = computeStereoPanGains(1, 'out_of_phase');
  assert.equal(hardRightOut.left, 0);
  assert.equal(hardRightOut.right, -1);

  const centerIn = computeStereoPanGains(0, 'in_phase');
  assert.ok(Math.abs(centerIn.left - Math.SQRT1_2) < 1e-9);
  assert.ok(Math.abs(centerIn.right - Math.SQRT1_2) < 1e-9);
  assert.ok(Math.abs(centerIn.left * centerIn.left + centerIn.right * centerIn.right - 1) < 1e-9);

  const centerOut = computeStereoPanGains(0, 'out_of_phase');
  assert.ok(Math.abs(centerOut.left - Math.SQRT1_2) < 1e-9);
  assert.ok(Math.abs(centerOut.right + Math.SQRT1_2) < 1e-9);
});

test('channel routing and ping-pong alternation match expected sides', () => {
  assert.equal(channelModeToPan('left'), -1);
  assert.equal(channelModeToPan('right'), 1);
  assert.equal(channelModeToPan('center'), 0);
  assert.equal(channelModeToPan('pingpong', 'left'), -1);
  assert.equal(channelModeToPan('pingpong', 'right'), 1);

  assert.equal(channelModeToActiveChannel('left'), 'left');
  assert.equal(channelModeToActiveChannel('right'), 'right');
  assert.equal(channelModeToActiveChannel('center'), 'center');
  assert.equal(channelModeToActiveChannel('pingpong', 'right'), 'right');

  assert.equal(getPingPongSide(0, 1.0), 'left');
  assert.equal(getPingPongSide(0.95, 1.0), 'left');
  assert.equal(getPingPongSide(1.0, 1.0), 'right');
  assert.equal(getPingPongSide(2.1, 1.0), 'left');
  assert.equal(getPingPongSide(-1, 1.0), 'left');

  assert.equal(getChimeFrequency('left'), CHIME_FREQ_LEFT_HZ);
  assert.equal(getChimeFrequency('right'), CHIME_FREQ_RIGHT_HZ);
  assert.equal(getChimeFrequency('center'), CHIME_FREQ_CENTER_HZ);
});

test('logarithmic sweep math matches verified worked example midpoint (63.2 Hz)', () => {
  assert.equal(computeLogSweepProgress(-1, 6), 0);
  assert.equal(computeLogSweepProgress(3, 6), 0.5);
  assert.equal(computeLogSweepProgress(9, 6), 1);
  assert.equal(computeLogSweepProgress(2, 0), 0);

  const startRes = computeLogSweepFrequency(0, 6, 20, 200);
  if (!startRes.ok) assert.fail(startRes.error);
  assert.ok(Math.abs(startRes.hz - 20) < 1e-9);

  const midRes = computeLogSweepFrequency(3, 6, 20, 200);
  if (!midRes.ok) assert.fail(midRes.error);
  const expectedMid = 20 * Math.sqrt(10);
  assert.ok(Math.abs(midRes.hz - expectedMid) < 1e-9);
  assert.equal(Math.round(midRes.hz * 10) / 10, 63.2);

  const endRes = computeLogSweepFrequency(6, 6, 20, 200);
  if (!endRes.ok) assert.fail(endRes.error);
  assert.ok(Math.abs(endRes.hz - 200) < 1e-9);

  const badDur = computeLogSweepFrequency(1, 0, 20, 200);
  assert.equal(badDur.ok, false);
  if (!badDur.ok) assert.equal(badDur.error, 'invalid_duration');

  const badFreq = computeLogSweepFrequency(1, 6, 0, 200);
  assert.equal(badFreq.ok, false);
  if (!badFreq.ok) assert.equal(badFreq.error, 'invalid_frequency');
});

test('wavelength and room-mode table match verified 60 Hz example', () => {
  const res60 = computeWavelength(60);
  if (!res60.ok) assert.fail(res60.error);
  assert.ok(Math.abs(res60.data.periodMs - 1000 / 60) < 1e-9);
  assert.ok(Math.abs(res60.data.wavelengthMeters - 343 / 60) < 1e-9);
  assert.ok(Math.abs(res60.data.wavelengthFeet - (343 / 60) * 3.28084) < 1e-9);
  assert.ok(Math.abs(res60.data.halfWaveMeters - 343 / 120) < 1e-9);
  assert.equal(res60.data.wavelengthMeters.toFixed(2), '5.72');
  assert.equal(res60.data.wavelengthFeet.toFixed(2), '18.76');
  assert.equal(res60.data.halfWaveMeters.toFixed(2), '2.86');
  assert.equal(res60.data.halfWaveFeet.toFixed(2), '9.38');
  assert.equal(res60.data.periodMs.toFixed(2), '16.67');
  assert.equal(res60.data.zone, 'midbass');

  assert.equal(computeBassZone(30), 'sub');
  assert.equal(computeBassZone(80), 'midbass');
  assert.equal(computeBassZone(120), 'upperbass');

  const bad = computeWavelength(5);
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.error, 'invalid_frequency');

  const table = buildBassReferenceTable();
  assert.equal(table.length, 8);
  assert.equal(table[0].hz, 20);
  assert.equal(table[table.length - 1].hz, 120);
});

test('generatePinkNoiseBuffer is deterministic and peak-normalized', () => {
  const empty = generatePinkNoiseBuffer(0);
  assert.equal(empty.length, 0);

  const a = generatePinkNoiseBuffer(1024, 134);
  const b = generatePinkNoiseBuffer(1024, 134);
  assert.equal(a.length, 1024);
  let maxAbs = 0;
  for (let i = 0; i < a.length; i++) {
    assert.equal(a[i], b[i]);
    const abs = Math.abs(a[i]);
    if (abs > maxAbs) maxAbs = abs;
  }
  assert.ok(maxAbs > 0.85 && maxAbs <= 0.9001);
});

test('buildSineWavePath reflects inverted polarity accurately', () => {
  const normal = buildSineWavePath(200, 100, 1, 1, 0, false, 40);
  const inverted = buildSineWavePath(200, 100, 1, 1, 0, true, 40);
  assert.ok(normal.startsWith('M0,50'));
  assert.ok(inverted.startsWith('M0,50'));
  assert.notEqual(normal, inverted);

  // Quarter-cycle peak: normal goes UP (smaller y), inverted goes DOWN (larger y)
  const normalPts: string[] = normal.split(' ');
  const invertedPts: string[] = inverted.split(' ');
  const normalQuarterY = Number(normalPts[10].split(',')[1]);
  const invertedQuarterY = Number(invertedPts[10].split(',')[1]);
  assert.ok(normalQuarterY < 50);
  assert.ok(invertedQuarterY > 50);
  assert.ok(Math.abs(normalQuarterY + invertedQuarterY - 100) < 0.05);
});

test('buildStereoDiagnosticWav produces exact 44.1kHz stereo RIFF/WAVE matching worked example', () => {
  const expectedBytes = computeStereoWavByteLength(
    DEFAULT_SAMPLE_RATE,
    WAV_SEGMENT_SEC,
    WAV_GAP_SEC,
  );
  assert.equal(expectedBytes, 1217204);

  const res = buildStereoDiagnosticWav({
    sampleRate: DEFAULT_SAMPLE_RATE,
    volumePct: 25,
    phase: 'in_phase',
    signal: 'chime',
    segmentSec: WAV_SEGMENT_SEC,
    gapSec: WAV_GAP_SEC,
  });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.sampleCount, 304290);
  assert.equal(res.byteLength, 1217204);
  assert.equal(res.bytes.byteLength, 1217204);
  assert.ok(Math.abs(res.durationSec - 6.9) < 1e-9);

  const view = new DataView(res.bytes.buffer);
  assert.equal(readAscii(view, 0, 4), 'RIFF');
  assert.equal(view.getUint32(4, true), 1217204 - 8);
  assert.equal(readAscii(view, 8, 4), 'WAVE');
  assert.equal(readAscii(view, 12, 4), 'fmt ');
  assert.equal(view.getUint16(20, true), 1); // PCM
  assert.equal(view.getUint16(22, true), 2); // Stereo (2 channels)
  assert.equal(view.getUint32(24, true), 44100);
  assert.equal(view.getUint16(34, true), 16); // 16-bit
  assert.equal(readAscii(view, 36, 4), 'data');
  assert.equal(view.getUint32(40, true), 1217204 - 44);
  assert.equal(formatDiagnosticWavFilename('pink', 'out_of_phase'), 'speaker-test-stereo-pink-out-of-phase.wav');
});

test('stereo diagnostic WAV isolates L, R, gap, Center and inverts R in out_of_phase mode', () => {
  const sr = 8000;
  const segSec = 0.25; // 2000 frames
  const gapSec = 0.1; // 800 frames
  const segFrames = Math.round(segSec * sr);
  const gapFrames = Math.round(gapSec * sr);

  const inPhase = buildStereoDiagnosticWav({
    sampleRate: sr,
    volumePct: 50,
    phase: 'in_phase',
    signal: 'chime',
    segmentSec: segSec,
    gapSec,
  });
  if (!inPhase.ok) assert.fail(inPhase.error);
  const viewIn = new DataView(inPhase.bytes.buffer);

  const outPhase = buildStereoDiagnosticWav({
    sampleRate: sr,
    volumePct: 50,
    phase: 'out_of_phase',
    signal: 'chime',
    segmentSec: segSec,
    gapSec,
  });
  if (!outPhase.ok) assert.fail(outPhase.error);
  const viewOut = new DataView(outPhase.bytes.buffer);

  // Segment 1 (Left only): sample at non-zero-crossing offset near midpoint
  const leftFrame = Math.floor(segFrames / 2) + 3;
  const leftPos = 44 + leftFrame * 4;
  assert.notEqual(viewIn.getInt16(leftPos, true), 0);
  assert.equal(viewIn.getInt16(leftPos + 2, true), 0);

  // Midpoint of gap 1 (silence)
  const gapFrame = segFrames + Math.floor(gapFrames / 2);
  const gapPos = 44 + gapFrame * 4;
  assert.equal(viewIn.getInt16(gapPos, true), 0);
  assert.equal(viewIn.getInt16(gapPos + 2, true), 0);

  // Segment 2 (Right only): sample at non-zero-crossing offset near midpoint
  const rightFrame = segFrames + gapFrames + Math.floor(segFrames / 2) + 3;
  const rightPos = 44 + rightFrame * 4;
  assert.equal(viewIn.getInt16(rightPos, true), 0);
  assert.notEqual(viewIn.getInt16(rightPos + 2, true), 0);

  // Segment 3 (Center dual mono): L == R for in_phase, L == -R for out_of_phase
  const centerFrame = (segFrames + gapFrames) * 2 + Math.floor(segFrames / 2) + 3;
  const centerPos = 44 + centerFrame * 4;
  const inL = viewIn.getInt16(centerPos, true);
  const inR = viewIn.getInt16(centerPos + 2, true);
  assert.ok(Math.abs(inL) > 100);
  assert.ok(Math.abs(inL - inR) <= 1);

  const outL = viewOut.getInt16(centerPos, true);
  const outR = viewOut.getInt16(centerPos + 2, true);
  assert.equal(outL, inL);
  assert.ok(Math.abs(outL + outR) <= 1);

  // Pink noise option produces valid stereo output
  const pinkRes = buildStereoDiagnosticWav({
    sampleRate: sr,
    volumePct: 30,
    phase: 'in_phase',
    signal: 'pink',
    segmentSec: segSec,
    gapSec,
  });
  if (!pinkRes.ok) assert.fail(pinkRes.error);
  const viewPink = new DataView(pinkRes.bytes.buffer);
  assert.notEqual(viewPink.getInt16(leftPos, true), viewIn.getInt16(leftPos, true));
});

test('buildStereoDiagnosticWav rejects invalid options with error codes', () => {
  const badSr = buildStereoDiagnosticWav({ sampleRate: 1000 });
  assert.equal(badSr.ok, false);
  if (!badSr.ok) assert.equal(badSr.error, 'invalid_sample_rate');

  const badVol = buildStereoDiagnosticWav({ volumePct: 120 });
  assert.equal(badVol.ok, false);
  if (!badVol.ok) assert.equal(badVol.error, 'invalid_volume');

  const badSeg = buildStereoDiagnosticWav({ segmentSec: 0.01 });
  assert.equal(badSeg.ok, false);
  if (!badSeg.ok) assert.equal(badSeg.error, 'invalid_duration');
});
