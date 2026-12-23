import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FLAT_NOTES,
  MAX_CHORD_TEXT,
  SHARP_NOTES,
  transposeChord,
  transposeSheet,
} from '../src/apps/chord-transposer/transpose.ts';

describe('chord-transposer', () => {
  it('exports the expected chromatic note tables and limit constant', () => {
    assert.equal(MAX_CHORD_TEXT, 200_000);
    assert.equal(SHARP_NOTES.length, 12);
    assert.equal(FLAT_NOTES.length, 12);
    assert.deepEqual(SHARP_NOTES, [
      'C',
      'C#',
      'D',
      'D#',
      'E',
      'F',
      'F#',
      'G',
      'G#',
      'A',
      'A#',
      'B',
    ]);
    assert.deepEqual(FLAT_NOTES, [
      'C',
      'Db',
      'D',
      'Eb',
      'E',
      'F',
      'Gb',
      'G',
      'Ab',
      'A',
      'Bb',
      'B',
    ]);
  });

  it('matches the worked example: G, D/F#, Em7, C shifted +2 semitones -> A, E/G#, F#m7, D', () => {
    const res = transposeSheet('G  D/F#  Em7  C', 2);
    assert.equal(res.output, 'A  E/G#  F#m7 D');
    assert.equal(res.chordsChanged, 4);
    assert.deepEqual(res.uniqueChords, ['A', 'E/G#', 'F#m7', 'D']);
    assert.equal(res.capoFret, 10);
  });

  it('handles slash chords, complex extensions, and preserves exact suffixes', () => {
    assert.equal(transposeChord('D/F#', 2), 'E/G#');
    assert.equal(transposeChord('Cmaj7/G', -2), 'Bbmaj7/F');
    assert.equal(transposeChord('Cadd9', 5), 'Fadd9');
    assert.equal(transposeChord('Gsus4', -1, 'flats'), 'Gbsus4');
    assert.equal(transposeChord('Am7b5', 3, 'sharps'), 'Cm7b5');
    assert.equal(transposeChord('F#dim7', 1), 'Gdim7');
    assert.equal(transposeChord('E°7', 2), 'F#°7');
    assert.equal(transposeChord('C+7', 4), 'E+7');
    assert.equal(transposeChord('Bb6/9', 2), 'C6/9');
    assert.equal(transposeChord('C7(b9,#11)', 2), 'D7(b9,#11)');
    assert.equal(transposeChord('Bbm/Ab', 2), 'Cm/Bb');
  });

  it('supports sharps vs flats vs auto accidental preferences', () => {
    assert.equal(transposeChord('C', 1, 'sharps'), 'C#');
    assert.equal(transposeChord('C', 1, 'flats'), 'Db');
    assert.equal(transposeChord('G', 3, 'sharps'), 'A#');
    assert.equal(transposeChord('G', 3, 'flats'), 'Bb');

    // Auto keeps flats for flat inputs or negative shifts, sharps for positive shifts
    assert.equal(transposeChord('Bb', 2, 'auto'), 'C');
    assert.equal(transposeChord('Bb', -1, 'auto'), 'A');
    assert.equal(transposeChord('Ab', 2, 'auto'), 'Bb');
    assert.equal(transposeChord('C', -2, 'auto'), 'Bb');
    assert.equal(transposeChord('E', 2, 'auto'), 'F#');

    // Explicit sharps/flats converts spelling even at 0 semitones
    assert.equal(transposeChord('Gb', 0, 'auto'), 'Gb');
    assert.equal(transposeChord('Gb', 0, 'sharps'), 'F#');
    assert.equal(transposeChord('F#', 0, 'flats'), 'Gb');
  });

  it('rejects non-chord tokens with null', () => {
    assert.equal(transposeChord('', 2), null);
    assert.equal(transposeChord('Hello', 2), null);
    assert.equal(transposeChord('Verse', 2), null);
    assert.equal(transposeChord('G/H', 2), null);
    assert.equal(transposeChord('I', 2), null);
    assert.equal(transposeChord('Amazing', 2), null);
    assert.equal(transposeChord('Dimmed', 2), null);
    assert.equal(transposeChord('G.', 2), null);
  });

  it('transposes inline ChordPro brackets while leaving section headers and lyrics untouched', () => {
    const input = [
      '[Verse 1]',
      '[G]Amazing [D/F#]grace, how [Em7]sweet the [Cadd9]sound',
      'A wretch like me I once was found',
    ].join('\n');

    const res = transposeSheet(input, 2);
    assert.equal(
      res.output,
      [
        '[Verse 1]',
        '[A]Amazing [E/G#]grace, how [F#m7]sweet the [Dadd9]sound',
        'A wretch like me I once was found',
      ].join('\n'),
    );
    assert.equal(res.chordsChanged, 4);
    assert.deepEqual(res.uniqueChords, ['A', 'E/G#', 'F#m7', 'Dadd9']);
  });

  it('preserves column alignment on standalone chord lines when chord lengths grow or shrink', () => {
    const input = [
      'G        D/F#     Em7       Cadd9',
      'Amazing  grace,   how sweet the sound',
    ].join('\n');

    // Em7 (3 chars) -> F#m7 (4 chars): trailing space shrinks from 7 to 6 so Cadd9 stays at col 28
    const up = transposeSheet(input, 2);
    const upLines = up.output.split('\n');
    assert.equal(upLines[0], 'A        E/G#     F#m7      Dadd9');
    assert.equal(upLines[1], 'Amazing  grace,   how sweet the sound');
    assert.equal(upLines[0].indexOf('Dadd9'), input.split('\n')[0].indexOf('Cadd9'));

    // Shrinking chord names: F#m7 (4 chars) -> Em7 (3 chars): trailing space expands from 6 to 7
    const back = transposeSheet(up.output, -2);
    assert.equal(back.output, input);
  });

  it('handles barlines on standalone chord lines and leaves ambiguous lyric lines untouched', () => {
    const input = [
      '| G | D/F# / | Em7 - C |',
      'A long time ago in a land far away',
      'Am I dreaming or awake',
    ].join('\n');

    const res = transposeSheet(input, 2);
    assert.equal(
      res.output,
      [
        '| A | E/G# / | F#m7 - D |',
        'A long time ago in a land far away',
        'Am I dreaming or awake',
      ].join('\n'),
    );
    assert.equal(res.chordsChanged, 4);
  });

  it('computes capoFret accurately across negative, zero, and positive semitone shifts', () => {
    assert.equal(transposeSheet('G', 0).capoFret, 0);
    assert.equal(transposeSheet('G', -2).capoFret, 2);
    assert.equal(transposeSheet('G', -5).capoFret, 5);
    assert.equal(transposeSheet('G', 2).capoFret, 10);
    assert.equal(transposeSheet('G', 11).capoFret, 1);
    assert.equal(transposeSheet('G', -11).capoFret, 11);
    assert.equal(transposeSheet('G', -12).capoFret, 0);
    assert.equal(transposeSheet('G', 12).capoFret, 0);
  });

  it('handles empty text and 0-semitone identity cleanly', () => {
    const empty = transposeSheet('', 2);
    assert.deepEqual(empty, {
      output: '',
      chordsChanged: 0,
      uniqueChords: [],
      capoFret: 10,
    });

    const zero = transposeSheet('G  D/F#  Em7  G', 0);
    assert.equal(zero.output, 'G  D/F#  Em7  G');
    assert.equal(zero.chordsChanged, 0);
    assert.deepEqual(zero.uniqueChords, ['G', 'D/F#', 'Em7']);
    assert.equal(zero.capoFret, 0);
  });

  it('enforces MAX_CHORD_TEXT size limit and validates semitones', () => {
    const atLimit = 'C'.repeat(MAX_CHORD_TEXT);
    // Single giant non-chord token stays untouched without throwing
    const ok = transposeSheet(atLimit, 2);
    assert.equal(ok.output.length, MAX_CHORD_TEXT);

    assert.throws(() => transposeSheet('C'.repeat(MAX_CHORD_TEXT + 1), 2), {
      message: 'limit',
    });

    assert.throws(() => transposeChord('C', Number.NaN), {
      message: 'semitones',
    });
    assert.throws(() => transposeSheet('C', Number.POSITIVE_INFINITY), {
      message: 'semitones',
    });
  });

  it('keeps chord lines transposing around N.C., repeat markers, parentheses and attached barlines', () => {
    assert.equal(transposeSheet('G  C  N.C.  D', 2).output, 'A  D  N.C.  E');
    assert.equal(transposeSheet('G C D x2', 2).output, 'A D E x2');
    assert.equal(transposeSheet('(G) % C', 2).output, '(A) % D');
    assert.equal(transposeSheet('|G  C|D', 2).output, '|A  D|E');
    // A line with no chord to move, and a lyric line, stay exactly as they were.
    assert.equal(transposeSheet('N.C.', 2).output, 'N.C.');
    assert.equal(transposeSheet('x2', 2).output, 'x2');
    assert.equal(transposeSheet('Amazing grace, how sweet', 2).output, 'Amazing grace, how sweet');
  });

  it('rejects over-long chord-like tokens quickly instead of backtracking', () => {
    const junk = `C${'b9'.repeat(25)}!`;
    const started = Date.now();
    assert.equal(transposeChord(junk, 2), null);
    assert.equal(transposeSheet(junk, 2).output, junk);
    assert.ok(Date.now() - started < 1000);
  });
});
