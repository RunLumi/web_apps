import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_FREQUENCY,
  DEFAULT_SAMPLE_RATE,
  DEFAULT_VOLUME_PCT,
  FREQUENCY_PRESETS,
  WAVEFORMS,
  buildToneWavBytes,
  buildWaveformPath,
  clampPan,
  computeAcoustics,
  formatWavFilename,
  hzToNote,
  hzToSliderPos,
  parseFrequencyInput,
  sampleWaveform,
  scaleFrequency,
  sliderPosToHz,
  validateFrequency,
} from '../src/apps/tone-generator/tone.ts';
import * as tone from '../src/apps/tone-generator/tone.ts';

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.slice(offset, offset + length));
}

describe('tone-generator pure math', () => {
  it('maps concert pitch frequencies to exact musical notes', () => {
    const a4 = hzToNote(440);
    assert.equal(a4.name, 'A4');
    assert.equal(a4.note, 'A');
    assert.equal(a4.octave, 4);
    assert.equal(a4.cents, 0);
    assert.equal(a4.targetHz, 440);

    const c4 = hzToNote(261.63);
    assert.equal(c4.name, 'C4');
    assert.equal(c4.cents, 0);

    const a5 = hzToNote(880);
    assert.equal(a5.name, 'A5');
    assert.equal(a5.cents, 0);

    const hz432 = hzToNote(432);
    assert.equal(hz432.name, 'A4');
    assert.ok(hz432.cents < -30 && hz432.cents > -33);
  });

  it('throws on non-positive or non-finite frequency in hzToNote', () => {
    assert.throws(() => hzToNote(0), RangeError);
    assert.throws(() => hzToNote(-440), RangeError);
    assert.throws(() => hzToNote(Number.NaN), RangeError);
  });

  it('matches the worked example for 440 Hz period and wavelength', () => {
    const res = computeAcoustics(DEFAULT_FREQUENCY);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.note.name, 'A4');
    assert.equal(res.data.note.cents, 0);
    assert.equal(res.data.periodMs.toFixed(3), '2.273');
    assert.equal(res.data.wavelengthMeters.toFixed(3), '0.780');
    assert.equal(res.data.wavelengthFeet.toFixed(3), '2.558');
  });

  it('validates frequency bounds (20 Hz to 20,000 Hz) and parses inputs', () => {
    assert.equal(DEFAULT_FREQUENCY, 440);
    assert.equal(DEFAULT_VOLUME_PCT, 25);

    const low = validateFrequency(19.99);
    assert.equal(low.ok, false);
    if (!low.ok) assert.equal(low.error, 'out_of_range');

    const high = validateFrequency(20001);
    assert.equal(high.ok, false);
    if (!high.ok) assert.equal(high.error, 'out_of_range');

    const empty = parseFrequencyInput('   ');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty');

    const bad = parseFrequencyInput('440hz');
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.error, 'not_a_number');

    const commaThousands = parseFrequencyInput('1,000');
    if (!commaThousands.ok) assert.fail(commaThousands.error);
    assert.equal(commaThousands.hz, 1000);

    const commaDecimal = parseFrequencyInput('261,63');
    if (!commaDecimal.ok) assert.fail(commaDecimal.error);
    assert.equal(commaDecimal.hz, 261.63);

    const minBound = validateFrequency(20);
    if (!minBound.ok) assert.fail(minBound.error);
    assert.equal(minBound.hz, 20);

    const maxBound = validateFrequency(20000);
    if (!maxBound.ok) assert.fail(maxBound.error);
    assert.equal(maxBound.hz, 20000);
  });

  it('scales frequencies by octaves and respects bounds', () => {
    const down = scaleFrequency(440, 0.5);
    if (!down.ok) assert.fail(down.error);
    assert.equal(down.hz, 220);

    const up = scaleFrequency(440, 2);
    if (!up.ok) assert.fail(up.error);
    assert.equal(up.hz, 880);

    const tooLow = scaleFrequency(30, 0.5);
    assert.equal(tooLow.ok, false);

    const tooHigh = scaleFrequency(12000, 2);
    assert.equal(tooHigh.ok, false);
  });

  it('keeps log-scale slider conversion monotonic and clamps pan', () => {
    assert.equal(hzToSliderPos(20), 0);
    assert.equal(hzToSliderPos(20000), 1000);
    const midPos = hzToSliderPos(440);
    const roundTrip = sliderPosToHz(midPos);
    assert.ok(Math.abs(roundTrip - 440) <= 2);

    assert.equal(clampPan(-2), -1);
    assert.equal(clampPan(2), 1);
    assert.equal(clampPan(Number.NaN), 0);
    assert.equal(clampPan(-0.45), -0.45);
  });

  it('bounds all 4 waveform generators strictly within [-1, 1]', () => {
    for (const wf of WAVEFORMS) {
      for (let i = -20; i <= 200; i++) {
        const value = sampleWaveform(wf, i / 50);
        assert.ok(
          Number.isFinite(value) && value >= -1 && value <= 1,
          `${wf} out of bounds at phase ${i / 50}: ${value}`,
        );
      }
      const path = buildWaveformPath(wf, 480, 176, 2);
      assert.ok(path.startsWith('M'));
      assert.ok(path.includes(' L'));
    }

    assert.ok(Math.abs(sampleWaveform('sine', 0)) < 1e-12);
    assert.ok(Math.abs(sampleWaveform('sine', 0.25) - 1) < 1e-12);
    assert.equal(sampleWaveform('square', 0.1), 1);
    assert.equal(sampleWaveform('square', 0.6), -1);
    assert.ok(Math.abs(sampleWaveform('triangle', 0.25) - 1) < 1e-12);
    assert.ok(Math.abs(sampleWaveform('triangle', 0.75) + 1) < 1e-12);
    assert.ok(Math.abs(sampleWaveform('sawtooth', 0.5)) < 1e-12);
  });

  it('generates valid 16-bit mono PCM WAV files with exact headers, byte length, and fade envelope', () => {
    const durationSec = 3;
    const res = buildToneWavBytes(440, 'sine', durationSec, 0.25, DEFAULT_SAMPLE_RATE);
    if (!res.ok) assert.fail(res.error);

    const expectedSamples = durationSec * DEFAULT_SAMPLE_RATE;
    const expectedBytes = 44 + expectedSamples * 2;
    assert.equal(res.sampleCount, expectedSamples);
    assert.equal(res.byteLength, expectedBytes);
    assert.equal(res.bytes.byteLength, expectedBytes);

    assert.equal(readAscii(res.bytes, 0, 4), 'RIFF');
    assert.equal(readAscii(res.bytes, 8, 4), 'WAVE');
    assert.equal(readAscii(res.bytes, 12, 4), 'fmt ');
    assert.equal(readAscii(res.bytes, 36, 4), 'data');

    const view = new DataView(res.bytes.buffer, res.bytes.byteOffset, res.bytes.byteLength);
    assert.equal(view.getUint32(4, true), expectedBytes - 8);
    assert.equal(view.getUint32(16, true), 16);
    assert.equal(view.getUint16(20, true), 1); // PCM
    assert.equal(view.getUint16(22, true), 1); // mono
    assert.equal(view.getUint32(24, true), DEFAULT_SAMPLE_RATE);
    assert.equal(view.getUint32(28, true), DEFAULT_SAMPLE_RATE * 2);
    assert.equal(view.getUint16(32, true), 2);
    assert.equal(view.getUint16(34, true), 16);
    assert.equal(view.getUint32(40, true), expectedSamples * 2);

    // Fade-in starts at 0 and fade-out ends at 0
    assert.equal(view.getInt16(44, true), 0);
    assert.equal(view.getInt16(44 + (expectedSamples - 1) * 2, true), 0);

    // Mid-tone amplitude matches ~0.25 * 32767
    let maxAbs = 0;
    for (let i = 1000; i < 3000; i++) {
      const sample = Math.abs(view.getInt16(44 + i * 2, true));
      if (sample > maxAbs) maxAbs = sample;
    }
    assert.ok(maxAbs > 7800 && maxAbs < 8300, `Unexpected peak amplitude: ${maxAbs}`);
  });

  it('rejects invalid WAV export parameters', () => {
    assert.equal(buildToneWavBytes(10, 'sine', 2, 0.25).ok, false);
    assert.equal(buildToneWavBytes(25000, 'sine', 2, 0.25).ok, false);
    assert.equal(buildToneWavBytes(440, 'sine', 0, 0.25).ok, false);
    assert.equal(buildToneWavBytes(440, 'sine', 11, 0.25).ok, false);
    assert.equal(buildToneWavBytes(440, 'sine', 2, 1.5).ok, false);
    assert.equal(buildToneWavBytes(440, 'sine', 2, -0.1).ok, false);
    assert.equal(buildToneWavBytes(440, 'sine', 2, 0.25, 1000).ok, false);
  });

  it('includes all required presets and formats clean WAV filenames', () => {
    const presetHz = FREQUENCY_PRESETS.map((p) => p.hz);
    assert.deepEqual(presetHz, [100, 256, 432, 440, 528, 1000, 4000, 8000]);
    assert.equal(formatWavFilename(440, 'sine', 3), 'tone-440hz-sine-3s.wav');
    assert.equal(formatWavFilename(261.63, 'triangle', 5), 'tone-261p63hz-triangle-5s.wav');
  });

  it('reads a dot as a thousands separator in decimal-comma locales', () => {
    const hz = (raw: string) => {
      const res = parseFrequencyInput(raw, ',');
      return res.ok ? res.hz : res.error;
    };
    assert.equal(hz('20.000'), 20000);
    assert.equal(hz('1.000'), 1000);
    assert.equal(hz('1.000,5'), 1000.5);
    assert.equal(hz('261,63'), 261.63);
    assert.equal(hz('261.63'), 261.63);
    assert.equal(hz('1,000'), 'out_of_range');
    assert.equal(hz('20.001'), 'out_of_range');
    assert.equal(hz('1,000.5'), 'not_a_number');

    const dotLocale = parseFrequencyInput('20.000');
    assert.deepEqual(dotLocale, { ok: true, hz: 20 });
  });

  it('shows both decimals of a frequency below 100 Hz', () => {
    assert.ok(tone.HZ_FORMAT);
    const show = (value: number) => new Intl.NumberFormat('en', tone.HZ_FORMAT).format(value);
    assert.equal(show(99.99), '99.99');
    assert.equal(show(27.25), '27.25');
    assert.equal(show(440), '440');
  });
});
