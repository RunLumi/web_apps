import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHORD_IDS,
  DEFAULT_CATEGORY,
  DEFAULT_FRET_MAX,
  DEFAULT_ROOT_INDEX,
  DEFAULT_SCALE_ID,
  DEFAULT_TUNING_ID,
  SCALE_IDS,
  TUNING_IDS,
  buildFretboardSnapshot,
  buildPatternDetail,
  buildPlaybackNotes,
  computeStringStrokeWidth,
  getFullNoteName,
  getNoteName,
  getTuningLabel,
  midiToHz,
  normalizePitchClass,
  validateFretWindow,
} from '../src/apps/guitar-fretboard-visualizer/fretboard.ts';

test('catalog counts cover 12 scales, 11 chords, and 7 tunings', () => {
  assert.equal(SCALE_IDS.length, 12);
  assert.equal(CHORD_IDS.length, 11);
  assert.equal(TUNING_IDS.length, 7);
});

test('pitch math and enharmonic spelling handle negatives and reference pitches', () => {
  assert.equal(normalizePitchClass(0), 0);
  assert.equal(normalizePitchClass(-1), 11);
  assert.equal(normalizePitchClass(25), 1);
  assert.equal(normalizePitchClass(Number.NaN), 0);

  assert.equal(getNoteName(1, 'sharp'), 'C#');
  assert.equal(getNoteName(1, 'flat'), 'Db');
  assert.equal(getNoteName(10, 'sharp'), 'A#');
  assert.equal(getNoteName(10, 'flat'), 'Bb');

  assert.equal(getFullNoteName(40, 'sharp'), 'E2');
  assert.equal(getFullNoteName(45, 'sharp'), 'A2');
  assert.equal(getFullNoteName(69, 'sharp'), 'A4');
  assert.equal(getFullNoteName(28, 'sharp'), 'E1');

  assert.ok(Math.abs(midiToHz(69) - 440) < 1e-9);
  assert.ok(Math.abs(midiToHz(45) - 110) < 1e-9);
  assert.ok(Math.abs(midiToHz(57) - 220) < 1e-9);
  assert.ok(Math.abs(midiToHz(40) - 82.4068892282175) < 1e-6);
});

test('worked example: A Minor Pentatonic on Standard tuning frets 0-15 and window 5-8', () => {
  const res = buildFretboardSnapshot({
    rootIndex: DEFAULT_ROOT_INDEX, // A = 9
    category: DEFAULT_CATEGORY, // scale
    patternId: DEFAULT_SCALE_ID, // minor-pentatonic
    tuningId: DEFAULT_TUNING_ID, // standard
    fretMax: DEFAULT_FRET_MAX, // 15
    accidental: 'sharp',
    labelMode: 'note',
    windowEnabled: true,
    windowStart: 5,
    windowEnd: 8,
  });

  if (!res.ok) assert.fail(res.error);
  const snap = res.data;

  assert.equal(snap.rootName, 'A');
  assert.equal(snap.pattern.formula, 'R – b3 – 4 – 5 – b7');
  assert.deepEqual(
    snap.pattern.notes.map((n) => n.noteName),
    ['A', 'C', 'D', 'E', 'G'],
  );
  assert.deepEqual(
    snap.pattern.notes.map((n) => n.semitones),
    [0, 3, 5, 7, 10],
  );
  assert.equal(snap.tuningLabel, 'E-A-D-G-B-E');
  assert.equal(snap.strings.length, 6);
  // Top-to-bottom order: string 1 (high E) first, string 6 (low E) last.
  assert.equal(snap.strings[0].stringNumber, 1);
  assert.equal(snap.strings[0].openMidi, 64);
  assert.equal(snap.strings[5].stringNumber, 6);
  assert.equal(snap.strings[5].openMidi, 40);

  // 7 active notes per string across 6 strings = 42 total positions.
  assert.equal(snap.activePositionCount, 42);
  for (const row of snap.strings) {
    const activeOnString = row.cells.filter((c) => c.isActive);
    assert.equal(activeOnString.length, 7);
    const inWindowOnString = activeOnString.filter((c) => c.inWindow);
    assert.equal(inWindowOnString.length, 2);
  }
  assert.equal(snap.windowPositionCount, 12);

  // Verify A2 at fret 5 of low E string (index 5) and A4 at fret 5 of high E string (index 0).
  const lowEA2 = snap.strings[5].cells[5];
  assert.equal(lowEA2.fullNoteName, 'A2');
  assert.equal(lowEA2.midi, 45);
  assert.ok(Math.abs(lowEA2.hz - 110) < 1e-6);
  assert.equal(lowEA2.isRoot, true);
  assert.equal(lowEA2.inWindow, true);

  const highEA4 = snap.strings[0].cells[5];
  assert.equal(highEA4.fullNoteName, 'A4');
  assert.equal(highEA4.midi, 69);
  assert.ok(Math.abs(highEA4.hz - 440) < 1e-6);
  assert.equal(highEA4.isRoot, true);
});

test('all 12 scales and 11 chords build valid pattern details with exact root pitch', () => {
  for (const scaleId of SCALE_IDS) {
    const res = buildPatternDetail(0, 'scale', scaleId, 'flat');
    if (!res.ok) assert.fail(`${scaleId}: ${res.error}`);
    assert.equal(res.data.notes[0].noteName, 'C');
    assert.equal(res.data.notes[0].isRoot, true);
    assert.equal(res.data.notes[0].interval, 'R');
    assert.ok(res.data.notes.length >= 5);
  }

  for (const chordId of CHORD_IDS) {
    const res = buildPatternDetail(7, 'chord', chordId, 'sharp');
    if (!res.ok) assert.fail(`${chordId}: ${res.error}`);
    assert.equal(res.data.notes[0].noteName, 'G');
    assert.equal(res.data.notes[0].isRoot, true);
    assert.equal(res.data.notes[0].interval, 'R');
    assert.ok(res.data.notes.length >= 2);
  }
});

test('add9 chord, augmented chord, blues scale, and label modes work accurately', () => {
  const add9 = buildFretboardSnapshot({
    rootIndex: 0, // C
    category: 'chord',
    patternId: 'add9',
    tuningId: 'standard',
    fretMax: 12,
    accidental: 'sharp',
    labelMode: 'degree',
  });
  if (!add9.ok) assert.fail(add9.error);
  assert.equal(add9.data.pattern.formula, 'R – 3 – 5 – 9');
  assert.deepEqual(
    add9.data.pattern.notes.map((n) => n.semitones),
    [0, 4, 7, 14],
  );
  // Check that D on string 4 (open D = 50, fret 0) is labeled as degree '9'.
  const dStringOpen = add9.data.strings[3].cells[0];
  assert.equal(dStringOpen.noteName, 'D');
  assert.equal(dStringOpen.isActive, true);
  assert.equal(dStringOpen.label, '9');

  const aug = buildPatternDetail(0, 'chord', 'augmented', 'sharp');
  if (!aug.ok) assert.fail(aug.error);
  assert.equal(aug.data.formula, 'R – 3 – #5');
  assert.deepEqual(
    aug.data.notes.map((n) => n.noteName),
    ['C', 'E', 'G#'],
  );

  const blues = buildFretboardSnapshot({
    rootIndex: 9,
    category: 'scale',
    patternId: 'blues',
    tuningId: 'standard',
    fretMax: 12,
    accidental: 'flat',
    labelMode: 'interval',
  });
  if (!blues.ok) assert.fail(blues.error);
  assert.equal(blues.data.pattern.formula, 'R – b3 – 4 – b5 – 5 – b7');
  assert.equal(blues.data.pattern.notes[3].noteName, 'Eb');
  // Fret 6 on low E string is A# / Bb -> fret 6 on A string is Eb (b5).
  const ebOnAString = blues.data.strings[4].cells[6];
  assert.equal(ebOnAString.noteName, 'Eb');
  assert.equal(ebOnAString.label, 'b5');
});

test('all 7 tunings including 4-string bass and Eb standard configure strings correctly', () => {
  assert.equal(getTuningLabel('eb-standard', 'flat'), 'Eb-Ab-Db-Gb-Bb-Eb');
  assert.equal(getTuningLabel('open-d', 'sharp'), 'D-A-D-F#-A-D');
  assert.equal(getTuningLabel('dadgad', 'sharp'), 'D-A-D-G-A-D');
  assert.equal(getTuningLabel('open-g', 'sharp'), 'D-G-D-G-B-D');
  assert.equal(getTuningLabel('drop-d', 'sharp'), 'D-A-D-G-B-E');
  assert.equal(getTuningLabel('bass-standard', 'sharp'), 'E-A-D-G');

  const bassRes = buildFretboardSnapshot({
    rootIndex: 4, // E
    category: 'scale',
    patternId: 'minor-pentatonic',
    tuningId: 'bass-standard',
    fretMax: 22,
    accidental: 'sharp',
    labelMode: 'note',
  });
  if (!bassRes.ok) assert.fail(bassRes.error);
  assert.equal(bassRes.data.strings.length, 4);
  assert.equal(bassRes.data.strings.every((s) => s.isWound), true);
  assert.equal(bassRes.data.strings[3].openMidi, 28); // E1
  assert.equal(bassRes.data.strings[0].openMidi, 43); // G2
  assert.ok(computeStringStrokeWidth(28, true) > computeStringStrokeWidth(43, true));
  assert.ok(computeStringStrokeWidth(40, false) > computeStringStrokeWidth(64, false));

  for (const tuningId of TUNING_IDS) {
    const res = buildFretboardSnapshot({
      rootIndex: 0,
      category: 'chord',
      patternId: 'major',
      tuningId,
      fretMax: 12,
      accidental: 'sharp',
      labelMode: 'note',
    });
    if (!res.ok) assert.fail(`${tuningId}: ${res.error}`);
    assert.ok(res.data.activePositionCount > 0);
  }
});

test('playback note generator creates ascending scale and chord strum sequences', () => {
  const scaleSnap = buildFretboardSnapshot({
    rootIndex: 9,
    category: 'scale',
    patternId: 'minor-pentatonic',
    tuningId: 'standard',
    fretMax: 15,
    accidental: 'sharp',
    labelMode: 'note',
  });
  if (!scaleSnap.ok) assert.fail(scaleSnap.error);
  const scaleNotes = buildPlaybackNotes(scaleSnap.data);
  // 5 pentatonic tones + octave resolution = 6 notes.
  assert.equal(scaleNotes.length, 6);
  assert.equal(scaleNotes[0].midi, 57); // A3
  assert.equal(scaleNotes[5].midi, 69); // A4
  for (let i = 1; i < scaleNotes.length; i += 1) {
    assert.ok(scaleNotes[i].midi > scaleNotes[i - 1].midi);
    assert.ok(scaleNotes[i].delaySec > scaleNotes[i - 1].delaySec);
  }

  const chordSnap = buildFretboardSnapshot({
    rootIndex: 0, // C major
    category: 'chord',
    patternId: 'major',
    tuningId: 'standard',
    fretMax: 15,
    accidental: 'sharp',
    labelMode: 'note',
  });
  if (!chordSnap.ok) assert.fail(chordSnap.error);
  const chordNotes = buildPlaybackNotes(chordSnap.data);
  assert.ok(chordNotes.length >= 3);
  assert.equal(chordNotes[0].noteName, 'C'); // Starts on root
  // Verify strum delays increase strictly
  for (let i = 1; i < chordNotes.length; i += 1) {
    assert.ok(chordNotes[i].delaySec > chordNotes[i - 1].delaySec);
  }

  // Narrow window with no root falls back gracefully to stacked chord triad.
  const emptyWinSnap = buildFretboardSnapshot({
    rootIndex: 6, // F#
    category: 'chord',
    patternId: 'major',
    tuningId: 'standard',
    fretMax: 15,
    accidental: 'sharp',
    labelMode: 'note',
    windowEnabled: true,
    windowStart: 0,
    windowEnd: 0,
  });
  if (!emptyWinSnap.ok) assert.fail(emptyWinSnap.error);
  const fallbackNotes = buildPlaybackNotes(emptyWinSnap.data);
  assert.equal(fallbackNotes.length, 3);
});

test('validation rejects invalid roots, patterns, tunings, fret ranges, and windows', () => {
  assert.equal(validateFretWindow(5, 8, 15), true);
  assert.equal(validateFretWindow(0, 0, 12), true);
  assert.equal(validateFretWindow(9, 5, 15), false);
  assert.equal(validateFretWindow(-1, 4, 15), false);
  assert.equal(validateFretWindow(5, 16, 15), false);
  assert.equal(validateFretWindow(2.5, 5, 15), false);

  const badRoot = buildFretboardSnapshot({
    rootIndex: 12,
    category: 'scale',
    patternId: 'major',
    tuningId: 'standard',
    fretMax: 12,
    accidental: 'sharp',
    labelMode: 'note',
  });
  if (!badRoot.ok) {
    assert.equal(badRoot.error, 'invalid_root');
  } else {
    assert.fail('Expected invalid_root');
  }

  const badPattern = buildFretboardSnapshot({
    rootIndex: 0,
    category: 'scale',
    patternId: 'major-nonexistent' as unknown as 'major',
    tuningId: 'standard',
    fretMax: 12,
    accidental: 'sharp',
    labelMode: 'note',
  });
  if (!badPattern.ok) {
    assert.equal(badPattern.error, 'invalid_pattern');
  } else {
    assert.fail('Expected invalid_pattern');
  }

  const badTuning = buildFretboardSnapshot({
    rootIndex: 0,
    category: 'scale',
    patternId: 'major',
    tuningId: 'unknown' as unknown as 'standard',
    fretMax: 12,
    accidental: 'sharp',
    labelMode: 'note',
  });
  if (!badTuning.ok) {
    assert.equal(badTuning.error, 'invalid_tuning');
  } else {
    assert.fail('Expected invalid_tuning');
  }

  const badFretMax = buildFretboardSnapshot({
    rootIndex: 0,
    category: 'scale',
    patternId: 'major',
    tuningId: 'standard',
    fretMax: 18 as unknown as 15,
    accidental: 'sharp',
    labelMode: 'note',
  });
  if (!badFretMax.ok) {
    assert.equal(badFretMax.error, 'invalid_fret_range');
  } else {
    assert.fail('Expected invalid_fret_range');
  }

  const badWindow = buildFretboardSnapshot({
    rootIndex: 0,
    category: 'scale',
    patternId: 'major',
    tuningId: 'standard',
    fretMax: 12,
    accidental: 'sharp',
    labelMode: 'note',
    windowEnabled: true,
    windowStart: 10,
    windowEnd: 5,
  });
  if (!badWindow.ok) {
    assert.equal(badWindow.error, 'invalid_window');
  } else {
    assert.fail('Expected invalid_window');
  }
});
