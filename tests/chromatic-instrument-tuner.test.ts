import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONCERT_A4,
  HISTORY_CAPACITY,
  MAX_CONCERT_A4,
  MIN_CONCERT_A4,
  TUNING_PRESETS,
  appendPitchHistory,
  buildTuningSheetSummary,
  centsBetween,
  clampCents,
  computeDemoFrequency,
  computeRms,
  detectPitchYin,
  evaluatePitch,
  findNearestString,
  frequencyToMidi,
  generateTestWaveform,
  getTuningPreset,
  midiToFrequency,
  midiToNoteLabel,
  validateConcertPitch,
} from '../src/apps/chromatic-instrument-tuner/tuner.ts';

describe('chromatic-instrument-tuner: worked example & music theory math', () => {
  it('matches the worked example for Guitar Standard at A4=440 Hz and A4=432 Hz', () => {
    const a2Hz = midiToFrequency(45, 440);
    const e2Hz = midiToFrequency(40, 440);
    assert.equal(a2Hz, 110);
    assert.ok(Math.abs(e2Hz - 82.41) < 0.01, `expected ~82.41 Hz, got ${e2Hz}`);

    const deviation = centsBetween(109.37, a2Hz);
    assert.ok(Math.abs(deviation - -9.94) < 0.02, `expected ~-9.94c, got ${deviation}`);

    const a2At432 = midiToFrequency(45, 432);
    assert.equal(a2At432, 108);
    const shiftCents = centsBetween(a2At432, a2Hz);
    assert.ok(Math.abs(shiftCents - -31.77) < 0.02, `expected ~-31.77c, got ${shiftCents}`);
  });

  it('round-trips MIDI and frequency accurately', () => {
    for (const midi of [28, 36, 40, 45, 50, 55, 59, 60, 64, 69, 76]) {
      const hz = midiToFrequency(midi, 440);
      assert.ok(Math.abs(frequencyToMidi(hz, 440) - midi) < 1e-9);
    }
    assert.equal(midiToFrequency(69, 442), 442);
    assert.equal(frequencyToMidi(0, 440), 0);
    assert.equal(frequencyToMidi(-100, 440), 0);
    assert.equal(centsBetween(0, 440), 0);
    assert.equal(centsBetween(440, 0), 0);
  });

  it('formats sharp and flat note labels correctly across octaves', () => {
    assert.deepEqual(midiToNoteLabel(60, 'sharp'), { letter: 'C', octave: 4, full: 'C4' });
    assert.deepEqual(midiToNoteLabel(69, 'sharp'), { letter: 'A', octave: 4, full: 'A4' });
    assert.deepEqual(midiToNoteLabel(39, 'sharp'), { letter: 'D\u266f', octave: 2, full: 'D\u266f2' });
    assert.deepEqual(midiToNoteLabel(39, 'flat'), { letter: 'E\u266d', octave: 2, full: 'E\u266d2' });
    assert.deepEqual(midiToNoteLabel(54, 'flat'), { letter: 'G\u266d', octave: 3, full: 'G\u266d3' });
  });

  it('validates concert pitch A4 within 415–466 Hz', () => {
    assert.deepEqual(validateConcertPitch(MIN_CONCERT_A4), { ok: true, a4Hz: 415 });
    assert.deepEqual(validateConcertPitch(DEFAULT_CONCERT_A4), { ok: true, a4Hz: 440 });
    assert.deepEqual(validateConcertPitch(MAX_CONCERT_A4), { ok: true, a4Hz: 466 });
    assert.deepEqual(validateConcertPitch(414.9), { ok: false, reason: 'range' });
    assert.deepEqual(validateConcertPitch(466.1), { ok: false, reason: 'range' });
    assert.deepEqual(validateConcertPitch(Number.NaN), { ok: false, reason: 'invalid' });
    assert.deepEqual(validateConcertPitch(Number.POSITIVE_INFINITY), { ok: false, reason: 'invalid' });
  });

  it('clamps cents to gauge limits', () => {
    assert.equal(clampCents(-120), -50);
    assert.equal(clampCents(88), 50);
    assert.equal(clampCents(-12.3), -12.3);
    assert.equal(clampCents(Number.NaN), 0);
  });
});

describe('chromatic-instrument-tuner: presets & string evaluation', () => {
  it('provides 12 complete tuning presets with valid unique string numbers', () => {
    assert.equal(TUNING_PRESETS.length, 12);
    const ids = new Set(TUNING_PRESETS.map((p) => p.id));
    assert.equal(ids.size, 12);

    for (const preset of TUNING_PRESETS) {
      if (preset.id === 'chromatic') {
        assert.equal(preset.strings.length, 0);
        continue;
      }
      assert.ok(preset.strings.length >= 4);
      const stringNums = new Set(preset.strings.map((s) => s.stringNumber));
      assert.equal(stringNums.size, preset.strings.length);
      for (const s of preset.strings) {
        assert.ok(s.midi >= 24 && s.midi <= 96);
      }
    }
  });

  it('detects nearest string automatically and respects manual string lock', () => {
    const guitar = getTuningPreset('guitar-standard');
    const nearD3 = findNearestString(147.2, guitar, 440);
    assert.ok(nearD3);
    assert.equal(nearD3.stringNumber, 4);
    assert.equal(nearD3.midi, 50);

    // Auto mode evaluates against nearest string (D3)
    const autoEval = evaluatePitch({
      freqHz: 147.2,
      preset: guitar,
      a4Hz: 440,
      toleranceCents: 5,
    });
    assert.equal(autoEval.matchedStringNumber, 4);
    assert.equal(autoEval.targetFull, 'D3');
    assert.equal(autoEval.direction, 'in-tune');

    // Manual lock forces target to string 5 (A2 = 110 Hz)
    const lockedEval = evaluatePitch({
      freqHz: 147.2,
      preset: guitar,
      lockedStringNumber: 5,
      a4Hz: 440,
      toleranceCents: 5,
    });
    assert.equal(lockedEval.matchedStringNumber, 5);
    assert.equal(lockedEval.targetFull, 'A2');
    assert.equal(lockedEval.direction, 'sharp');
    assert.equal(lockedEval.clampedCents, 50);
  });

  it('classifies flat, in-tune, and sharp according to tolerance', () => {
    const flatPitch = evaluatePitch({ freqHz: 109.37, a4Hz: 440, toleranceCents: 5 });
    assert.equal(flatPitch.direction, 'flat');
    assert.equal(flatPitch.inTune, false);

    const inTuneLoose = evaluatePitch({ freqHz: 109.37, a4Hz: 440, toleranceCents: 10 });
    assert.equal(inTuneLoose.direction, 'in-tune');
    assert.equal(inTuneLoose.inTune, true);

    const sharpPitch = evaluatePitch({ freqHz: 442.5, a4Hz: 440, toleranceCents: 5 });
    assert.equal(sharpPitch.direction, 'sharp');
    assert.equal(sharpPitch.inTune, false);
  });

  it('handles Ukulele re-entrant G4-C4-E4-A4 tuning accurately', () => {
    const uke = getTuningPreset('ukulele-gcea');
    assert.deepEqual(
      uke.strings.map((s) => midiToNoteLabel(s.midi, 'sharp').full),
      ['G4', 'C4', 'E4', 'A4'],
    );
    const nearest = findNearestString(392.0, uke, 440);
    assert.ok(nearest);
    assert.equal(nearest.stringNumber, 4); // high G4
  });
});

describe('chromatic-instrument-tuner: YIN fundamental pitch detector', () => {
  it('detects pure sine A4 (440 Hz) accurately with parabolic interpolation', () => {
    const buf = generateTestWaveform(440, 44100, 4096, [1], 0.6);
    const res = detectPitchYin(buf, 44100);
    assert.equal(res.detected, true);
    assert.ok(Math.abs(res.frequencyHz - 440) < 0.25, `got ${res.frequencyHz}`);
    assert.ok(res.confidence > 0.95);
  });

  it('detects harmonic-rich Guitar A2 (110 Hz) without octave error', () => {
    const buf = generateTestWaveform(110, 44100, 4096, [1, 0.7, 0.4, 0.25], 0.6);
    const res = detectPitchYin(buf, 44100);
    assert.equal(res.detected, true);
    assert.ok(Math.abs(res.frequencyHz - 110) < 0.2, `got ${res.frequencyHz}`);
    assert.ok(res.confidence > 0.95);
  });

  it('detects low Guitar E2 (82.41 Hz) and Bass E1 (41.20 Hz)', () => {
    const guitarE2 = generateTestWaveform(82.41, 44100, 4096, [1, 0.6, 0.3], 0.55);
    const resE2 = detectPitchYin(guitarE2, 44100);
    assert.equal(resE2.detected, true);
    assert.ok(Math.abs(resE2.frequencyHz - 82.41) < 0.25, `E2 got ${resE2.frequencyHz}`);

    const bassE1 = generateTestWaveform(41.2, 44100, 4096, [1, 0.5, 0.2], 0.55);
    const resE1 = detectPitchYin(bassE1, 44100);
    assert.equal(resE1.detected, true);
    assert.ok(Math.abs(resE1.frequencyHz - 41.2) < 0.3, `E1 got ${resE1.frequencyHz}`);
  });

  it('detects Violin E5 (659.25 Hz) and detuned 436 Hz accurately', () => {
    const violinE5 = generateTestWaveform(659.25, 48000, 4096, [1, 0.35, 0.15], 0.5);
    const resE5 = detectPitchYin(violinE5, 48000);
    assert.equal(resE5.detected, true);
    assert.ok(Math.abs(resE5.frequencyHz - 659.25) < 0.8, `E5 got ${resE5.frequencyHz}`);

    const detuned = generateTestWaveform(436, 44100, 4096, [1, 0.4], 0.5);
    const resDetuned = detectPitchYin(detuned, 44100);
    assert.equal(resDetuned.detected, true);
    assert.ok(Math.abs(resDetuned.frequencyHz - 436) < 0.3, `436 got ${resDetuned.frequencyHz}`);
  });

  it('rejects silence, invalid buffers, and non-periodic noise', () => {
    const silence = new Float32Array(4096);
    assert.equal(computeRms(silence), 0);
    const silentRes = detectPitchYin(silence, 44100);
    assert.equal(silentRes.detected, false);
    assert.equal(silentRes.reason, 'silence');

    const tooShort = new Float32Array(32);
    assert.equal(detectPitchYin(tooShort, 44100).reason, 'invalid');
    assert.equal(detectPitchYin(silence, 1000).reason, 'invalid');

    // Deterministic pseudo-random non-periodic noise
    const noise = new Float32Array(4096);
    let seed = 1234567;
    for (let i = 0; i < noise.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      noise[i] = ((seed / 0xffffffff) * 2 - 1) * 0.4;
    }
    const noiseRes = detectPitchYin(noise, 44100);
    assert.equal(noiseRes.detected, false);
    assert.equal(noiseRes.reason, 'no-pitch');
  });
});

describe('chromatic-instrument-tuner: demo signal, history & summary export', () => {
  it('computes exact static and animated demo frequencies', () => {
    const staticHz = computeDemoFrequency(110, 0, 0, false);
    assert.equal(staticHz, 110);

    const flatHz = computeDemoFrequency(110, -15, 0, false);
    assert.ok(Math.abs(centsBetween(flatHz, 110) - -15) < 1e-6);

    const animHz = computeDemoFrequency(110, 0, 1.0, true);
    assert.notEqual(animHz, 110);
    assert.ok(Math.abs(centsBetween(animHz, 110)) < 5);
  });

  it('caps pitch history ring buffer at capacity', () => {
    let list: ReturnType<typeof appendPitchHistory> = [];
    for (let i = 1; i <= HISTORY_CAPACITY + 10; i++) {
      list = appendPitchHistory(
        list,
        {
          index: i,
          cents: 0,
          clampedCents: 0,
          frequencyHz: 440,
          noteFull: 'A4',
          inTune: true,
        },
        HISTORY_CAPACITY,
      );
    }
    assert.equal(list.length, HISTORY_CAPACITY);
    assert.equal(list[0].index, 11);
    assert.equal(list[list.length - 1].index, HISTORY_CAPACITY + 10);
  });

  it('builds a clean tuning sheet summary string', () => {
    const guitar = getTuningPreset('guitar-standard');
    const pitch = evaluatePitch({ freqHz: 110, preset: guitar, a4Hz: 440 });
    const summary = buildTuningSheetSummary(
      {
        title: 'RunLumi Instrument Tuning Sheet',
        instrument: 'Tuning',
        instrumentName: 'Guitar Standard',
        concertPitch: 'Concert pitch',
        tolerance: 'Tolerance',
        stringPrefix: 'String',
        chromaticNote: 'Chromatic free',
        lastReading: 'Current reading',
        hzUnit: 'Hz',
      },
      {
        preset: guitar,
        a4Hz: 440,
        accidental: 'sharp',
        toleranceCents: 5,
        activePitch: pitch,
      },
    );
    assert.match(summary, /A4 = 440\.0 Hz/);
    assert.match(summary, /String 6: E2 — 82\.41 Hz/);
    assert.match(summary, /String 5: A2 — 110\.00 Hz/);
    assert.match(summary, /Current reading: A2 \(110\.00 Hz, \+0\.0¢\)/);
  });
});
