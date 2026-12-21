import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CIRCLE_OF_FIFTHS_ORDER,
  DEFAULT_A4_HZ,
  MAX_A4_HZ,
  MAX_BPM,
  MAX_VOLUME_PCT,
  MIN_A4_HZ,
  MIN_BPM,
  MIN_VOLUME_PCT,
  PIANO_END_MIDI,
  PIANO_START_MIDI,
  PROGRESSIONS,
  ROOT_OPTIONS,
  SCALE_SPECS,
  buildCircleOfFifths,
  buildDiatonicChords,
  buildPianoKeys,
  buildScaleNotes,
  formatSummaryExport,
  getCircleIndexForKey,
  getKeyRelationships,
  getKeySignatureAccidentals,
  getRelativeMajorPitchClass,
  getRelativeMinorPitchClass,
  midiToFreqHz,
  midiToNoteWithOctave,
  normalizePitchClass,
  resolveProgression,
  shouldUseFlats,
  validateA4Hz,
  validateTempo,
  validateVolume,
} from '../src/apps/music-scale-chord-finder/theory.ts';

describe('music-scale-chord-finder theory engine', () => {
  it('defines 12 roots and 14 distinct scales/modes', () => {
    assert.equal(ROOT_OPTIONS.length, 12);
    assert.equal(SCALE_SPECS.length, 14);
    const ids = new Set(SCALE_SPECS.map((s) => s.id));
    assert.equal(ids.size, 14);
    for (const expectedId of [
      'major',
      'natural-minor',
      'harmonic-minor',
      'melodic-minor',
      'dorian',
      'phrygian',
      'lydian',
      'mixolydian',
      'locrian',
      'major-pentatonic',
      'minor-pentatonic',
      'blues',
      'whole-tone',
      'diminished',
    ]) {
      assert.ok(ids.has(expectedId as (typeof SCALE_SPECS)[number]['id']), `missing ${expectedId}`);
    }
  });

  it('builds exact C Major scale notes and worked example frequencies', () => {
    const notes = buildScaleNotes(0, 'major', 'auto', DEFAULT_A4_HZ);
    assert.deepEqual(
      notes.map((n) => n.name),
      ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
    );
    assert.equal(notes[0].midi, 60);
    assert.equal(notes[0].freqHz, 261.63); // C4
    assert.equal(notes[2].freqHz, 329.63); // E4
    assert.equal(notes[4].freqHz, 392); // G4
    assert.equal(notes[5].freqHz, 440); // A4
    assert.equal(midiToFreqHz(69, 440), 440);
    assert.equal(midiToNoteWithOctave(69, false), 'A4');
  });

  it('builds exact A Natural Minor scale notes', () => {
    const notes = buildScaleNotes(9, 'natural-minor', 'auto', DEFAULT_A4_HZ);
    assert.deepEqual(
      notes.map((n) => n.name),
      ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
    );
  });

  it('handles enharmonic auto-spelling for flat and sharp keys', () => {
    assert.equal(shouldUseFlats(5, 'major', 'auto'), true); // F major uses Bb
    const fMajor = buildScaleNotes(5, 'major', 'auto');
    assert.deepEqual(
      fMajor.map((n) => n.name),
      ['F', 'G', 'A', 'Bb', 'C', 'D', 'E'],
    );

    assert.equal(shouldUseFlats(7, 'major', 'auto'), false); // G major uses F#
    const gMajor = buildScaleNotes(7, 'major', 'auto');
    assert.deepEqual(
      gMajor.map((n) => n.name),
      ['G', 'A', 'B', 'C', 'D', 'E', 'F#'],
    );

    // Explicit override
    const dFlatAsSharps = buildScaleNotes(1, 'major', 'sharps');
    assert.equal(dFlatAsSharps[0].name, 'C#');
    const cSharpAsFlats = buildScaleNotes(1, 'major', 'flats');
    assert.equal(cSharpAsFlats[0].name, 'Db');
  });

  it('builds exact C Major diatonic triads and 7th chords', () => {
    const chords = buildDiatonicChords(0, 'major', 'auto');
    assert.equal(chords.length, 7);
    assert.deepEqual(
      chords.map((c) => c.roman),
      ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'],
    );
    assert.deepEqual(
      chords.map((c) => c.triadSymbol),
      ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim'],
    );
    assert.deepEqual(
      chords.map((c) => c.seventhSymbol),
      ['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bm7♭5'],
    );
    assert.deepEqual(chords[0].triadNotes, ['C', 'E', 'G']);
    assert.deepEqual(chords[1].seventhNotes, ['D', 'F', 'A', 'C']);
    assert.deepEqual(chords[4].seventhNotes, ['G', 'B', 'D', 'F']);
  });

  it('builds harmonic minor chords accurately (V major, vii° dim)', () => {
    const chords = buildDiatonicChords(9, 'harmonic-minor', 'auto');
    assert.equal(chords[0].triadSymbol, 'Am');
    assert.equal(chords[2].triadSymbol, 'Caug');
    assert.equal(chords[4].triadSymbol, 'E');
    assert.equal(chords[4].seventhSymbol, 'E7');
    assert.equal(chords[6].triadSymbol, 'G#dim');
    assert.equal(chords[6].seventhSymbol, 'G#dim7');
  });

  it('builds valid chord voicings for non-7-note scales inside the 2-octave piano', () => {
    for (const scaleId of ['major-pentatonic', 'minor-pentatonic', 'blues', 'whole-tone', 'diminished'] as const) {
      const chords = buildDiatonicChords(0, scaleId, 'auto');
      assert.ok(chords.length >= 5, `${scaleId} should expose at least 5 chords`);
      for (const c of chords) {
        for (const m of [...c.triadMidis, ...c.seventhMidis]) {
          assert.ok(
            m >= PIANO_START_MIDI && m <= PIANO_END_MIDI,
            `${scaleId} chord ${c.triadSymbol} midi ${m} out of range`,
          );
        }
      }
    }
  });

  it('keeps all C–B chord voicings within the 2-octave C4–B5 piano range', () => {
    const keys = buildPianoKeys(PIANO_START_MIDI, PIANO_END_MIDI, 440);
    assert.equal(keys.length, 24);
    assert.equal(keys.filter((k) => !k.isBlack).length, 14);
    assert.equal(keys.filter((k) => k.isBlack).length, 10);

    for (let pc = 0; pc < 12; pc += 1) {
      const chords = buildDiatonicChords(pc, 'major', 'auto');
      for (const c of chords) {
        for (const m of c.seventhMidis) {
          assert.ok(m >= PIANO_START_MIDI && m <= PIANO_END_MIDI);
        }
      }
    }
  });

  it('resolves all 5 classic chord progressions accurately', () => {
    assert.equal(PROGRESSIONS.length, 5);
    const popAxis = resolveProgression(0, 'major', 'pop-axis', 'triad', 'auto');
    assert.deepEqual(
      popAxis.map((s) => s.symbol),
      ['C', 'G', 'Am', 'F'],
    );
    const iiVI = resolveProgression(0, 'major', 'jazz-turnaround', 'seventh', 'auto');
    assert.deepEqual(
      iiVI.map((s) => s.symbol),
      ['Dm7', 'G7', 'Cmaj7'],
    );
    const oneFourFive = resolveProgression(0, 'major', 'three-chord', 'triad', 'auto');
    assert.deepEqual(
      oneFourFive.map((s) => s.symbol),
      ['C', 'F', 'G'],
    );
    const minorAnthem = resolveProgression(9, 'natural-minor', 'minor-anthem', 'triad', 'auto');
    assert.deepEqual(
      minorAnthem.map((s) => s.symbol),
      ['Am', 'F', 'C', 'G'],
    );
    const fifties = resolveProgression(0, 'major', 'fifties', 'triad', 'auto');
    assert.deepEqual(
      fifties.map((s) => s.symbol),
      ['C', 'Am', 'F', 'G'],
    );
  });

  it('maps relative major/minor and Circle of Fifths geometry accurately', () => {
    assert.equal(getRelativeMinorPitchClass(0), 9); // C -> A
    assert.equal(getRelativeMajorPitchClass(9), 0); // A -> C
    assert.equal(getRelativeMinorPitchClass(7), 4); // G -> E
    assert.equal(getRelativeMajorPitchClass(2), 5); // D -> F

    const circle = buildCircleOfFifths(false);
    assert.equal(circle.length, 12);
    assert.deepEqual(
      circle.map((s) => s.majorPitchClass),
      [...CIRCLE_OF_FIFTHS_ORDER],
    );
    assert.deepEqual(
      circle.map((s) => s.majorName),
      ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'],
    );
    assert.equal(circle[0].minorName, 'Am');
    assert.equal(circle[1].accidentals, 1);
    assert.equal(circle[11].accidentals, -1);

    assert.equal(getCircleIndexForKey(0, 'major'), 0);
    assert.equal(getCircleIndexForKey(9, 'natural-minor'), 0);
    assert.equal(getCircleIndexForKey(2, 'dorian'), 0); // D Dorian belongs to C Major
    assert.equal(getKeySignatureAccidentals(0, 'major'), 0);
    assert.equal(getKeySignatureAccidentals(7, 'major'), 1);
    assert.equal(getKeySignatureAccidentals(5, 'major'), -1);

    const relC = getKeyRelationships(0, 'major', 'auto');
    assert.equal(relC.relativeRootName, 'A');
    assert.equal(relC.relativeScaleId, 'natural-minor');
    assert.equal(relC.subdominantName, 'F');
    assert.equal(relC.dominantName, 'G');
  });

  it('handles pitch-class normalization and input validation bounds', () => {
    assert.equal(normalizePitchClass(-1), 11);
    assert.equal(normalizePitchClass(12), 0);
    assert.equal(normalizePitchClass(25), 1);

    assert.deepEqual(validateTempo(MIN_BPM), { ok: true, value: MIN_BPM });
    assert.deepEqual(validateTempo(MAX_BPM), { ok: true, value: MAX_BPM });
    assert.equal(validateTempo(MIN_BPM - 1).ok, false);
    assert.equal(validateTempo(MAX_BPM + 1).ok, false);
    assert.equal(validateTempo(Number.NaN).ok, false);

    assert.deepEqual(validateVolume(MIN_VOLUME_PCT), { ok: true, value: MIN_VOLUME_PCT });
    assert.deepEqual(validateVolume(MAX_VOLUME_PCT), { ok: true, value: MAX_VOLUME_PCT });
    assert.equal(validateVolume(-5).ok, false);
    assert.equal(validateVolume(101).ok, false);

    assert.deepEqual(validateA4Hz(MIN_A4_HZ), { ok: true, value: MIN_A4_HZ });
    assert.deepEqual(validateA4Hz(MAX_A4_HZ), { ok: true, value: MAX_A4_HZ });
    assert.equal(validateA4Hz(400).ok, false);
    assert.equal(validateA4Hz(500).ok, false);
  });

  it('formats copyable scale & chord summary cleanly', () => {
    const notes = buildScaleNotes(0, 'major', 'auto', 440);
    const chords = buildDiatonicChords(0, 'major', 'auto');
    const summary = formatSummaryExport({
      rootName: 'C',
      scaleLabel: 'Major (Ionian)',
      notes,
      chords,
      chordMode: 'seventh',
      stepFormula: 'W–W–H–W–W–W–H',
    });
    assert.ok(summary.includes('C Major (Ionian)'));
    assert.ok(summary.includes('C – D – E – F – G – A – B'));
    assert.ok(summary.includes('Imaj7: Cmaj7 (C E G B)'));
    assert.ok(summary.includes('V7: G7 (G B D F)'));
  });
});
