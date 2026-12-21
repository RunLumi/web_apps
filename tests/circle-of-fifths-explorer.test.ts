import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CIRCLE_POSITIONS,
  DEFAULT_BPM,
  MAX_BPM,
  MIN_BPM,
  PROGRESSIONS,
  analyzeKey,
  annularWedgePath,
  buildKeySummaryText,
  buildPianoKeys,
  clampBpm,
  formatAccidentalsBadge,
  isValidBpm,
  midiToFreq,
  polarPoint,
  resolveProgression,
  wrapCircleIndex,
} from '../src/apps/circle-of-fifths-explorer/harmony.ts';

describe('circle-of-fifths-explorer harmony engine', () => {
  it('defines all 12 Circle of Fifths positions with accurate enharmonic splits', () => {
    assert.equal(CIRCLE_POSITIONS.length, 12);
    assert.equal(CIRCLE_POSITIONS[0].sharps.majorName, 'C');
    assert.equal(CIRCLE_POSITIONS[0].sharps.minorName, 'Am');
    assert.equal(CIRCLE_POSITIONS[0].sharps.accidentalsCount, 0);

    // Enharmonic split keys: 5 (B/Cb), 6 (F#/Gb), 7 (C#/Db)
    assert.equal(CIRCLE_POSITIONS[5].sharps.majorName, 'B');
    assert.equal(CIRCLE_POSITIONS[5].flats.majorName, 'C♭');
    assert.equal(CIRCLE_POSITIONS[5].sharps.accidentalsCount, 5);
    assert.equal(CIRCLE_POSITIONS[5].flats.accidentalsCount, 7);

    assert.equal(CIRCLE_POSITIONS[6].sharps.majorName, 'F♯');
    assert.equal(CIRCLE_POSITIONS[6].flats.majorName, 'G♭');
    assert.equal(CIRCLE_POSITIONS[6].sharps.accidentalsCount, 6);
    assert.equal(CIRCLE_POSITIONS[6].flats.accidentalsCount, 6);

    assert.equal(CIRCLE_POSITIONS[7].sharps.majorName, 'C♯');
    assert.equal(CIRCLE_POSITIONS[7].flats.majorName, 'D♭');
    assert.equal(CIRCLE_POSITIONS[7].sharps.accidentalsCount, 7);
    assert.equal(CIRCLE_POSITIONS[7].flats.accidentalsCount, 5);
  });

  it('matches the worked example: G major (1♯: F♯)', () => {
    const g = analyzeKey(1, 'major', 'sharps');
    assert.equal(g.keyLabel, 'G');
    assert.equal(g.relativeKeyLabel, 'Em');
    assert.equal(g.accidentalsBadge, '1♯');
    assert.deepEqual(g.accidentalsList, ['F♯']);
    assert.deepEqual(g.scaleNotes, ['G', 'A', 'B', 'C', 'D', 'E', 'F♯']);

    // Diatonic harmony wedge: IV=C, I=G, V=D, ii=Am, vi=Em, iii=Bm, vii°=F♯°
    assert.deepEqual(
      g.diatonicChords.map((c) => c.symbol),
      ['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F♯°'],
    );
    assert.deepEqual(
      g.diatonicChords.map((c) => c.seventhSymbol),
      ['Gmaj7', 'Am7', 'Bm7', 'Cmaj7', 'D7', 'Em7', 'F♯m7♭5'],
    );

    // Pop I–V–vi–IV
    const pop = resolveProgression(g, 'pop');
    assert.deepEqual(
      pop.map((s) => s.symbol),
      ['G', 'D', 'Em', 'C'],
    );

    // Jazz ii–V–I
    const jazz = resolveProgression(g, 'jazz');
    assert.deepEqual(
      jazz.map((s) => s.symbol),
      ['Am7', 'D7', 'Gmaj7'],
    );

    // Parallel minor borrowed chords from G minor
    assert.deepEqual(
      g.borrowedChords.map((b) => b.symbol),
      ['A°', 'B♭', 'Cm', 'E♭', 'F'],
    );
    assert.deepEqual(g.borrowedChords[2].notes, ['C', 'E♭', 'G']);
    assert.deepEqual(g.borrowedChords[3].notes, ['E♭', 'G', 'B♭']);
    assert.deepEqual(g.borrowedChords[4].notes, ['F', 'A', 'C']);

    // Close modulations sharing 6/7 notes: D major (2♯) and C major (0)
    const domMod = g.modulations.find((m) => m.kind === 'dominant');
    const subMod = g.modulations.find((m) => m.kind === 'subdominant');
    const relMod = g.modulations.find((m) => m.kind === 'relative');
    assert.equal(domMod?.keyLabel, 'D');
    assert.equal(domMod?.accidentalsLabel, '2♯');
    assert.equal(domMod?.sharedNotesCount, 6);
    assert.equal(subMod?.keyLabel, 'C');
    assert.equal(subMod?.accidentalsLabel, '0');
    assert.equal(subMod?.sharedNotesCount, 6);
    assert.equal(relMod?.keyLabel, 'Em');
    assert.equal(relMod?.sharedNotesCount, 7);
  });

  it('builds natural minor keys accurately with exact wheel wedge mapping', () => {
    const am = analyzeKey(0, 'minor', 'sharps');
    assert.equal(am.keyLabel, 'Am');
    assert.equal(am.relativeKeyLabel, 'C');
    assert.deepEqual(am.scaleNotes, ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    assert.deepEqual(
      am.diatonicChords.map((c) => c.roman),
      ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'],
    );
    assert.deepEqual(
      am.diatonicChords.map((c) => c.symbol),
      ['Am', 'B°', 'C', 'Dm', 'Em', 'F', 'G'],
    );

    // Check minor progression i–VI–III–VII
    const minorProg = resolveProgression(am, 'minor');
    assert.deepEqual(
      minorProg.map((s) => s.symbol),
      ['Am', 'F', 'C', 'G'],
    );

    // Check harmonic minor V7 borrowed chord in Am
    const v7 = am.borrowedChords.find((b) => b.roman === 'V7');
    assert.equal(v7?.symbol, 'E7');
    assert.equal(v7?.sourceKind, 'harmonicMinor');
    assert.deepEqual(v7?.notes, ['E', 'G♯', 'B', 'D']);
  });

  it('resolves all 6 famous chord progressions including 12-Bar Blues dominant 7ths', () => {
    assert.equal(PROGRESSIONS.length, 6);
    const c = analyzeKey(0, 'major', 'sharps');

    assert.deepEqual(
      resolveProgression(c, 'fifties').map((s) => s.symbol),
      ['C', 'Am', 'F', 'G'],
    );
    assert.deepEqual(
      resolveProgression(c, 'epic').map((s) => s.symbol),
      ['Am', 'F', 'C', 'G'],
    );

    const blues = resolveProgression(c, 'blues12');
    assert.equal(blues.length, 12);
    assert.deepEqual(
      blues.map((s) => s.symbol),
      ['C7', 'C7', 'C7', 'C7', 'F7', 'F7', 'C7', 'C7', 'G7', 'F7', 'C7', 'G7'],
    );
    assert.deepEqual(blues[0].notes, ['C', 'E', 'G', 'B♭']);
  });

  it('handles enharmonic flat keys properly (Gb major & Db major)', () => {
    const gb = analyzeKey(6, 'major', 'flats');
    assert.equal(gb.keyLabel, 'G♭');
    assert.equal(gb.relativeKeyLabel, 'E♭m');
    assert.equal(gb.accidentalsBadge, '6♭');
    assert.deepEqual(gb.scaleNotes, ['G♭', 'A♭', 'B♭', 'C♭', 'D♭', 'E♭', 'F']);

    const db = analyzeKey(7, 'major', 'flats');
    assert.equal(db.keyLabel, 'D♭');
    assert.deepEqual(db.scaleNotes, ['D♭', 'E♭', 'F', 'G♭', 'A♭', 'B♭', 'C']);
    assert.equal(db.diatonicChords[6].symbol, 'C°');
  });

  it('wraps negative and overflowing circle indices cleanly', () => {
    assert.equal(wrapCircleIndex(-1), 11);
    assert.equal(wrapCircleIndex(12), 0);
    assert.equal(wrapCircleIndex(13), 1);
    assert.equal(wrapCircleIndex(-13), 11);
    assert.equal(formatAccidentalsBadge(0, 'none'), '0');
    assert.equal(formatAccidentalsBadge(3, 'sharp'), '3♯');
    assert.equal(formatAccidentalsBadge(4, 'flat'), '4♭');
  });

  it('enforces strict BPM bounds and accurate MIDI-to-frequency conversion', () => {
    assert.equal(isValidBpm(DEFAULT_BPM), true);
    assert.equal(isValidBpm(MIN_BPM), true);
    assert.equal(isValidBpm(MAX_BPM), true);
    assert.equal(isValidBpm(MIN_BPM - 1), false);
    assert.equal(isValidBpm(MAX_BPM + 1), false);
    assert.equal(isValidBpm(Number.NaN), false);
    assert.equal(clampBpm(10), MIN_BPM);
    assert.equal(clampBpm(500), MAX_BPM);
    assert.equal(clampBpm(Number.POSITIVE_INFINITY), DEFAULT_BPM);

    assert.equal(Math.round(midiToFreq(69) * 100) / 100, 440);
    assert.equal(Math.round(midiToFreq(60) * 100) / 100, 261.63);
  });

  it('builds valid SVG polar/wedge geometry and 2-octave piano keys', () => {
    const top = polarPoint(240, 240, 100, 0);
    assert.equal(Math.round(top.x), 240);
    assert.equal(Math.round(top.y), 140);

    const path = annularWedgePath(240, 240, 100, 200, -15, 15);
    assert.match(path, /^M .* A .* L .* A .* Z$/);

    const piano = buildPianoKeys(60, 2, 34, 126);
    assert.equal(piano.keys.length, 24);
    assert.equal(piano.keys.filter((k) => !k.isBlack).length, 14);
    assert.equal(piano.keys.filter((k) => k.isBlack).length, 10);
    assert.equal(piano.totalWidth, 14 * 34);
  });

  it('generates a clean plain-text key cheat sheet summary', () => {
    const g = analyzeKey(1, 'major', 'sharps');
    const pop = resolveProgression(g, 'pop');
    const text = buildKeySummaryText(g, 'I–V–vi–IV', pop, {
      keyPrefix: 'Key',
      scaleLabel: 'Scale',
      signatureLabel: 'Signature',
      chordsLabel: 'Chords',
      progressionLabel: 'Progression',
    });
    assert.match(text, /Key: G \(major\)/);
    assert.match(text, /Signature: 1♯ \(F♯\)/);
    assert.match(text, /Scale: G - A - B - C - D - E - F♯/);
    assert.match(text, /Progression \[I–V–vi–IV\]: I\(G\) → V\(D\) → vi\(Em\) → IV\(C\)/);
  });
});
