/**
 * Pure music theory engine for Music Key & Scale Chord Finder.
 * Zero React, DOM, Web Audio, fetch, or storage dependencies.
 */

export type AccidentalMode = 'auto' | 'sharps' | 'flats';

export type ScaleId =
  | 'major'
  | 'natural-minor'
  | 'harmonic-minor'
  | 'melodic-minor'
  | 'dorian'
  | 'phrygian'
  | 'lydian'
  | 'mixolydian'
  | 'locrian'
  | 'major-pentatonic'
  | 'minor-pentatonic'
  | 'blues'
  | 'whole-tone'
  | 'diminished';

export type ChordQuality =
  | 'maj'
  | 'min'
  | 'dim'
  | 'aug'
  | 'sus2'
  | 'sus4'
  | '5'
  | 'maj7'
  | 'm7'
  | '7'
  | 'm7b5'
  | 'dim7'
  | 'mMaj7'
  | 'maj7#5'
  | '7#5'
  | 'custom';

export type ChordViewMode = 'triad' | 'seventh';

export type PlayStyle = 'strum' | 'arpeggio' | 'block';

export type ProgressionId =
  | 'pop-axis'
  | 'jazz-turnaround'
  | 'three-chord'
  | 'minor-anthem'
  | 'fifties';

export type RootOption = {
  pitchClass: number;
  sharp: string;
  flat: string;
  prefersFlat: boolean;
  display: string;
};

export type ScaleSpec = {
  id: ScaleId;
  intervals: readonly number[];
  degreeLabels: readonly string[];
  stepFormula: string;
  category: 'major-minor' | 'mode' | 'pentatonic-blues' | 'symmetric';
  parentMajorOffset: number | null;
  relativeQuality: 'major' | 'minor';
  prefersFlatByDefault: boolean;
};

export type ScaleNote = {
  degreeIndex: number;
  degreeLabel: string;
  interval: number;
  pitchClass: number;
  name: string;
  midi: number;
  freqHz: number;
};

export type DiatonicChord = {
  degreeIndex: number;
  roman: string;
  romanSeventh: string;
  rootPitchClass: number;
  rootName: string;
  triadQuality: ChordQuality;
  triadSymbol: string;
  triadSuffix: string;
  triadPitchClasses: number[];
  triadMidis: number[];
  triadNotes: string[];
  seventhQuality: ChordQuality;
  seventhSymbol: string;
  seventhSuffix: string;
  seventhPitchClasses: number[];
  seventhMidis: number[];
  seventhNotes: string[];
  isDiatonicExact: boolean;
};

export type PianoKeySpec = {
  midi: number;
  pitchClass: number;
  octave: number;
  isBlack: boolean;
  sharpName: string;
  flatName: string;
  whiteIndex: number;
  afterWhiteIndex: number;
  freqHz: number;
};

export type CircleOfFifthsSlice = {
  index: number;
  angleDeg: number;
  majorPitchClass: number;
  minorPitchClass: number;
  majorName: string;
  minorName: string;
  accidentals: number;
  subdominantIndex: number;
  dominantIndex: number;
};

export type ProgressionSpec = {
  id: ProgressionId;
  label: string;
  degreeIndices: readonly number[];
  preferredScale: 'major' | 'natural-minor';
};

export type ResolvedProgressionStep = {
  stepIndex: number;
  degreeIndex: number;
  chord: DiatonicChord;
  symbol: string;
  roman: string;
  midis: number[];
  notes: string[];
};

export type KeyRelationships = {
  relativeRootPitchClass: number;
  relativeScaleId: ScaleId;
  relativeRootName: string;
  parallelRootPitchClass: number;
  parallelScaleId: ScaleId;
  parallelRootName: string;
  parentMajorPitchClass: number | null;
  parentMajorName: string | null;
  dominantPitchClass: number;
  dominantName: string;
  subdominantPitchClass: number;
  subdominantName: string;
  keySignatureAccidentals: number;
};

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errorKey: string };

export const MIN_BPM = 40;
export const MAX_BPM = 220;
export const DEFAULT_BPM = 100;

export const MIN_VOLUME_PCT = 0;
export const MAX_VOLUME_PCT = 100;
export const DEFAULT_VOLUME_PCT = 70;

export const MIN_A4_HZ = 415;
export const MAX_A4_HZ = 466;
export const DEFAULT_A4_HZ = 440;

export const PIANO_START_MIDI = 60; // C4
export const PIANO_END_MIDI = 83; // B5 (2 full octaves = 24 keys)

export const SHARP_NAMES: readonly string[] = [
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
];

export const FLAT_NAMES: readonly string[] = [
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
];

const BLACK_KEY_PCS: ReadonlySet<number> = new Set([1, 3, 6, 8, 10]);

// Pitch classes that naturally use flat notation in major keys: F(5), Bb(10), Eb(3), Ab(8), Db(1), Gb(6)
const FLAT_MAJOR_KEYS: ReadonlySet<number> = new Set([1, 3, 5, 6, 8, 10]);

// Pitch classes that naturally use flat notation in minor keys: D(2), G(7), C(0), F(5), Bb(10), Eb(3)
const FLAT_MINOR_KEYS: ReadonlySet<number> = new Set([0, 2, 3, 5, 7, 10]);

export const ROOT_OPTIONS: readonly RootOption[] = Array.from({ length: 12 }, (_, pc) => {
  const sharp = SHARP_NAMES[pc];
  const flat = FLAT_NAMES[pc];
  const isAccidental = sharp !== flat;
  const prefersFlat = FLAT_MAJOR_KEYS.has(pc) && isAccidental;
  return {
    pitchClass: pc,
    sharp,
    flat,
    prefersFlat,
    display: isAccidental ? `${sharp}/${flat}` : sharp,
  };
});

export const CIRCLE_OF_FIFTHS_ORDER: readonly number[] = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];

export const CIRCLE_ACCIDENTALS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1];

function buildStepFormula(intervals: readonly number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < intervals.length; i += 1) {
    const cur = intervals[i];
    const next = i + 1 < intervals.length ? intervals[i + 1] : 12;
    const diff = next - cur;
    if (diff === 1) parts.push('H');
    else if (diff === 2) parts.push('W');
    else if (diff === 3) parts.push('m3');
    else if (diff === 4) parts.push('M3');
    else parts.push(`${diff}st`);
  }
  return parts.join('–');
}

export const SCALE_SPECS: readonly ScaleSpec[] = [
  {
    id: 'major',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    degreeLabels: ['1', '2', '3', '4', '5', '6', '7'],
    stepFormula: buildStepFormula([0, 2, 4, 5, 7, 9, 11]),
    category: 'major-minor',
    parentMajorOffset: 0,
    relativeQuality: 'major',
    prefersFlatByDefault: false,
  },
  {
    id: 'natural-minor',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    degreeLabels: ['1', '2', '♭3', '4', '5', '♭6', '♭7'],
    stepFormula: buildStepFormula([0, 2, 3, 5, 7, 8, 10]),
    category: 'major-minor',
    parentMajorOffset: 9,
    relativeQuality: 'minor',
    prefersFlatByDefault: false,
  },
  {
    id: 'harmonic-minor',
    intervals: [0, 2, 3, 5, 7, 8, 11],
    degreeLabels: ['1', '2', '♭3', '4', '5', '♭6', '7'],
    stepFormula: buildStepFormula([0, 2, 3, 5, 7, 8, 11]),
    category: 'major-minor',
    parentMajorOffset: null,
    relativeQuality: 'minor',
    prefersFlatByDefault: false,
  },
  {
    id: 'melodic-minor',
    intervals: [0, 2, 3, 5, 7, 9, 11],
    degreeLabels: ['1', '2', '♭3', '4', '5', '6', '7'],
    stepFormula: buildStepFormula([0, 2, 3, 5, 7, 9, 11]),
    category: 'major-minor',
    parentMajorOffset: null,
    relativeQuality: 'minor',
    prefersFlatByDefault: false,
  },
  {
    id: 'dorian',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    degreeLabels: ['1', '2', '♭3', '4', '5', '6', '♭7'],
    stepFormula: buildStepFormula([0, 2, 3, 5, 7, 9, 10]),
    category: 'mode',
    parentMajorOffset: 2,
    relativeQuality: 'minor',
    prefersFlatByDefault: false,
  },
  {
    id: 'phrygian',
    intervals: [0, 1, 3, 5, 7, 8, 10],
    degreeLabels: ['1', '♭2', '♭3', '4', '5', '♭6', '♭7'],
    stepFormula: buildStepFormula([0, 1, 3, 5, 7, 8, 10]),
    category: 'mode',
    parentMajorOffset: 4,
    relativeQuality: 'minor',
    prefersFlatByDefault: false,
  },
  {
    id: 'lydian',
    intervals: [0, 2, 4, 6, 7, 9, 11],
    degreeLabels: ['1', '2', '3', '♯4', '5', '6', '7'],
    stepFormula: buildStepFormula([0, 2, 4, 6, 7, 9, 11]),
    category: 'mode',
    parentMajorOffset: 5,
    relativeQuality: 'major',
    prefersFlatByDefault: false,
  },
  {
    id: 'mixolydian',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    degreeLabels: ['1', '2', '3', '4', '5', '6', '♭7'],
    stepFormula: buildStepFormula([0, 2, 4, 5, 7, 9, 10]),
    category: 'mode',
    parentMajorOffset: 7,
    relativeQuality: 'major',
    prefersFlatByDefault: false,
  },
  {
    id: 'locrian',
    intervals: [0, 1, 3, 5, 6, 8, 10],
    degreeLabels: ['1', '♭2', '♭3', '4', '♭5', '♭6', '♭7'],
    stepFormula: buildStepFormula([0, 1, 3, 5, 6, 8, 10]),
    category: 'mode',
    parentMajorOffset: 11,
    relativeQuality: 'minor',
    prefersFlatByDefault: true,
  },
  {
    id: 'major-pentatonic',
    intervals: [0, 2, 4, 7, 9],
    degreeLabels: ['1', '2', '3', '5', '6'],
    stepFormula: buildStepFormula([0, 2, 4, 7, 9]),
    category: 'pentatonic-blues',
    parentMajorOffset: 0,
    relativeQuality: 'major',
    prefersFlatByDefault: false,
  },
  {
    id: 'minor-pentatonic',
    intervals: [0, 3, 5, 7, 10],
    degreeLabels: ['1', '♭3', '4', '5', '♭7'],
    stepFormula: buildStepFormula([0, 3, 5, 7, 10]),
    category: 'pentatonic-blues',
    parentMajorOffset: 9,
    relativeQuality: 'minor',
    prefersFlatByDefault: false,
  },
  {
    id: 'blues',
    intervals: [0, 3, 5, 6, 7, 10],
    degreeLabels: ['1', '♭3', '4', '♭5', '5', '♭7'],
    stepFormula: buildStepFormula([0, 3, 5, 6, 7, 10]),
    category: 'pentatonic-blues',
    parentMajorOffset: 9,
    relativeQuality: 'minor',
    prefersFlatByDefault: false,
  },
  {
    id: 'whole-tone',
    intervals: [0, 2, 4, 6, 8, 10],
    degreeLabels: ['1', '2', '3', '♯4', '♯5', '♭7'],
    stepFormula: buildStepFormula([0, 2, 4, 6, 8, 10]),
    category: 'symmetric',
    parentMajorOffset: null,
    relativeQuality: 'major',
    prefersFlatByDefault: false,
  },
  {
    id: 'diminished',
    intervals: [0, 2, 3, 5, 6, 8, 9, 11],
    degreeLabels: ['1', '2', '♭3', '4', '♭5', '♭6', '6', '7'],
    stepFormula: buildStepFormula([0, 2, 3, 5, 6, 8, 9, 11]),
    category: 'symmetric',
    parentMajorOffset: null,
    relativeQuality: 'minor',
    prefersFlatByDefault: false,
  },
];

export const SCALE_IDS: readonly ScaleId[] = SCALE_SPECS.map((s) => s.id);

export const PROGRESSIONS: readonly ProgressionSpec[] = [
  { id: 'pop-axis', label: 'I–V–vi–IV', degreeIndices: [0, 4, 5, 3], preferredScale: 'major' },
  { id: 'jazz-turnaround', label: 'ii–V–I', degreeIndices: [1, 4, 0], preferredScale: 'major' },
  { id: 'three-chord', label: 'I–IV–V', degreeIndices: [0, 3, 4], preferredScale: 'major' },
  {
    id: 'minor-anthem',
    label: 'i–VI–III–VII',
    degreeIndices: [0, 5, 2, 6],
    preferredScale: 'natural-minor',
  },
  { id: 'fifties', label: 'I–vi–IV–V', degreeIndices: [0, 5, 3, 4], preferredScale: 'major' },
];

export function normalizePitchClass(pc: number): number {
  const rounded = Math.round(pc);
  return ((rounded % 12) + 12) % 12;
}

export function getScaleSpec(scaleId: ScaleId): ScaleSpec {
  const found = SCALE_SPECS.find((s) => s.id === scaleId);
  return found ?? SCALE_SPECS[0];
}

export function shouldUseFlats(
  rootPitchClass: number,
  scaleId: ScaleId,
  accidentalMode: AccidentalMode = 'auto',
): boolean {
  if (accidentalMode === 'flats') return true;
  if (accidentalMode === 'sharps') return false;
  const pc = normalizePitchClass(rootPitchClass);
  const spec = getScaleSpec(scaleId);
  if (spec.parentMajorOffset !== null) {
    const parentMajorPc = normalizePitchClass(pc - spec.parentMajorOffset);
    return FLAT_MAJOR_KEYS.has(parentMajorPc);
  }
  if (spec.relativeQuality === 'minor') {
    return FLAT_MINOR_KEYS.has(pc);
  }
  return FLAT_MAJOR_KEYS.has(pc);
}

export function getNoteName(pitchClass: number, useFlats = false): string {
  const pc = normalizePitchClass(pitchClass);
  return useFlats ? FLAT_NAMES[pc] : SHARP_NAMES[pc];
}

export function midiToFreqHz(midi: number, a4Hz: number = DEFAULT_A4_HZ): number {
  const freq = a4Hz * Math.pow(2, (midi - 69) / 12);
  return Math.round(freq * 100) / 100;
}

export function midiToNoteWithOctave(midi: number, useFlats = false): string {
  const pc = normalizePitchClass(midi);
  const octave = Math.floor(midi / 12) - 1;
  return `${getNoteName(pc, useFlats)}${octave}`;
}

export function buildPianoKeys(
  startMidi: number = PIANO_START_MIDI,
  endMidi: number = PIANO_END_MIDI,
  a4Hz: number = DEFAULT_A4_HZ,
): PianoKeySpec[] {
  const keys: PianoKeySpec[] = [];
  let whiteCount = 0;
  for (let midi = startMidi; midi <= endMidi; midi += 1) {
    const pc = normalizePitchClass(midi);
    const octave = Math.floor(midi / 12) - 1;
    const isBlack = BLACK_KEY_PCS.has(pc);
    const whiteIndex = isBlack ? -1 : whiteCount;
    const afterWhiteIndex = isBlack ? whiteCount - 1 : whiteCount;
    if (!isBlack) {
      whiteCount += 1;
    }
    keys.push({
      midi,
      pitchClass: pc,
      octave,
      isBlack,
      sharpName: SHARP_NAMES[pc],
      flatName: FLAT_NAMES[pc],
      whiteIndex,
      afterWhiteIndex,
      freqHz: midiToFreqHz(midi, a4Hz),
    });
  }
  return keys;
}

export function buildScaleNotes(
  rootPitchClass: number,
  scaleId: ScaleId,
  accidentalMode: AccidentalMode = 'auto',
  a4Hz: number = DEFAULT_A4_HZ,
  baseOctaveMidi: number = PIANO_START_MIDI,
): ScaleNote[] {
  const root = normalizePitchClass(rootPitchClass);
  const spec = getScaleSpec(scaleId);
  const useFlats = shouldUseFlats(root, scaleId, accidentalMode);
  return spec.intervals.map((interval, idx) => {
    const pc = normalizePitchClass(root + interval);
    const midi = baseOctaveMidi + root + interval;
    return {
      degreeIndex: idx,
      degreeLabel: spec.degreeLabels[idx] ?? String(idx + 1),
      interval,
      pitchClass: pc,
      name: getNoteName(pc, useFlats),
      midi,
      freqHz: midiToFreqHz(midi, a4Hz),
    };
  });
}

function classifyTriad(third: number, fifth: number): { quality: ChordQuality; suffix: string } {
  if (third === 4 && fifth === 7) return { quality: 'maj', suffix: '' };
  if (third === 3 && fifth === 7) return { quality: 'min', suffix: 'm' };
  if (third === 3 && fifth === 6) return { quality: 'dim', suffix: 'dim' };
  if (third === 4 && fifth === 8) return { quality: 'aug', suffix: 'aug' };
  if (third === 2 && fifth === 7) return { quality: 'sus2', suffix: 'sus2' };
  if (third === 5 && fifth === 7) return { quality: 'sus4', suffix: 'sus4' };
  if (fifth === 7) return { quality: '5', suffix: '5' };
  return { quality: 'custom', suffix: '' };
}

function classifySeventh(
  third: number,
  fifth: number,
  seventh: number,
): { quality: ChordQuality; suffix: string } {
  if (third === 4 && fifth === 7 && seventh === 11) return { quality: 'maj7', suffix: 'maj7' };
  if (third === 3 && fifth === 7 && seventh === 10) return { quality: 'm7', suffix: 'm7' };
  if (third === 4 && fifth === 7 && seventh === 10) return { quality: '7', suffix: '7' };
  if (third === 3 && fifth === 6 && seventh === 10) return { quality: 'm7b5', suffix: 'm7♭5' };
  if (third === 3 && fifth === 6 && seventh === 9) return { quality: 'dim7', suffix: 'dim7' };
  if (third === 3 && fifth === 7 && seventh === 11) return { quality: 'mMaj7', suffix: 'm(maj7)' };
  if (third === 4 && fifth === 8 && seventh === 11) return { quality: 'maj7#5', suffix: 'maj7♯5' };
  if (third === 4 && fifth === 8 && seventh === 10) return { quality: '7#5', suffix: '7♯5' };
  return classifyTriad(third, fifth);
}

const MAJOR_ROMAN_BASES: readonly string[] = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

function buildRomanLabel(
  degreeIndex: number,
  quality: ChordQuality,
  isSeventh: boolean,
  intervalFromRoot?: number,
): string {
  const baseIdx = degreeIndex % MAJOR_ROMAN_BASES.length;
  let numeral = MAJOR_ROMAN_BASES[baseIdx];
  const isLower =
    quality === 'min' ||
    quality === 'dim' ||
    quality === 'm7' ||
    quality === 'm7b5' ||
    quality === 'dim7' ||
    quality === 'mMaj7';
  if (isLower) {
    numeral = numeral.toLowerCase();
  }

  let acc = '';
  if (intervalFromRoot !== undefined) {
    const majorIntervals = [0, 2, 4, 5, 7, 9, 11];
    const diff = intervalFromRoot - majorIntervals[baseIdx];
    if (diff === -1) acc = '♭';
    else if (diff === 1) acc = '♯';
  }

  if (quality === 'dim') return `${acc}${numeral}°`;
  if (quality === 'aug') return `${acc}${numeral}+`;
  if (quality === 'm7b5') return `${acc}${numeral}ø7`;
  if (quality === 'dim7') return `${acc}${numeral}°7`;
  if (quality === 'maj7') return `${acc}${numeral}maj7`;
  if (quality === 'maj7#5') return `${acc}${numeral}+maj7`;
  if (quality === '7#5') return `${acc}${numeral}+7`;
  if (quality === 'mMaj7') return `${acc}${numeral}mM7`;
  if (quality === '7' || quality === 'm7') return `${acc}${numeral}7`;
  if (isSeventh) return `${acc}${numeral}7`;
  return `${acc}${numeral}`;
}

function buildCompactChordVoicing(pitchClasses: readonly number[], rootPc: number): number[] {
  const rootMidi = PIANO_START_MIDI + normalizePitchClass(rootPc);
  const midis: number[] = [rootMidi];
  let prev = rootMidi;
  for (let i = 1; i < pitchClasses.length; i += 1) {
    const targetPc = normalizePitchClass(pitchClasses[i]);
    let candidate = prev + 1;
    while (normalizePitchClass(candidate) !== targetPc) {
      candidate += 1;
    }
    if (candidate > PIANO_END_MIDI) {
      // Fold down one octave only if exceeding keyboard ceiling
      candidate -= 12;
    }
    midis.push(candidate);
    prev = candidate;
  }
  return midis.sort((a, b) => a - b);
}

function buildDiatonicChordFromScaleDegrees(
  rootPitchClass: number,
  intervals: readonly number[],
  degreeIndex: number,
  useFlats: boolean,
  isDiatonicExact: boolean,
): DiatonicChord {
  const len = intervals.length;
  const rInterval = intervals[degreeIndex % len];
  const tInterval = intervals[(degreeIndex + 2) % len] + (degreeIndex + 2 >= len ? 12 : 0);
  const fInterval = intervals[(degreeIndex + 4) % len] + (degreeIndex + 4 >= len ? 12 : 0);
  const sInterval = intervals[(degreeIndex + 6) % len] + (degreeIndex + 6 >= len ? 12 : 0);

  const third = (tInterval - rInterval + 24) % 12;
  const fifth = (fInterval - rInterval + 24) % 12;
  const seventh = (sInterval - rInterval + 24) % 12;

  const triadInfo = classifyTriad(third, fifth);
  const seventhInfo = classifySeventh(third, fifth, seventh);

  const rootPc = normalizePitchClass(rootPitchClass + rInterval);
  const thirdPc = normalizePitchClass(rootPc + third);
  const fifthPc = normalizePitchClass(rootPc + fifth);
  const seventhPc = normalizePitchClass(rootPc + seventh);

  const rootName = getNoteName(rootPc, useFlats);
  const triadPitchClasses = [rootPc, thirdPc, fifthPc];
  const seventhPitchClasses = [rootPc, thirdPc, fifthPc, seventhPc];

  const triadMidis = buildCompactChordVoicing(triadPitchClasses, rootPc);
  const seventhMidis = buildCompactChordVoicing(seventhPitchClasses, rootPc);

  const roman = buildRomanLabel(degreeIndex, triadInfo.quality, false, rInterval);
  const romanSeventh = buildRomanLabel(degreeIndex, seventhInfo.quality, true, rInterval);

  return {
    degreeIndex,
    roman: len === 7 ? buildNaturalRoman(degreeIndex, triadInfo.quality, false) : roman,
    romanSeventh:
      len === 7 ? buildNaturalRoman(degreeIndex, seventhInfo.quality, true) : romanSeventh,
    rootPitchClass: rootPc,
    rootName,
    triadQuality: triadInfo.quality,
    triadSymbol: `${rootName}${triadInfo.suffix}`,
    triadSuffix: triadInfo.suffix,
    triadPitchClasses,
    triadMidis,
    triadNotes: triadPitchClasses.map((pc) => getNoteName(pc, useFlats)),
    seventhQuality: seventhInfo.quality,
    seventhSymbol: `${rootName}${seventhInfo.suffix}`,
    seventhSuffix: seventhInfo.suffix,
    seventhPitchClasses,
    seventhMidis,
    seventhNotes: seventhPitchClasses.map((pc) => getNoteName(pc, useFlats)),
    isDiatonicExact,
  };
}

function buildNaturalRoman(
  degreeIndex: number,
  quality: ChordQuality,
  isSeventh: boolean,
): string {
  // For standard 7-note scales, keep clean classic numerals (I, ii, iii, IV, V, vi, vii°)
  return buildRomanLabel(degreeIndex, quality, isSeventh);
}

export function buildDiatonicChords(
  rootPitchClass: number,
  scaleId: ScaleId,
  accidentalMode: AccidentalMode = 'auto',
): DiatonicChord[] {
  const root = normalizePitchClass(rootPitchClass);
  const spec = getScaleSpec(scaleId);
  const useFlats = shouldUseFlats(root, scaleId, accidentalMode);

  if (spec.intervals.length === 7) {
    return spec.intervals.map((_, idx) =>
      buildDiatonicChordFromScaleDegrees(root, spec.intervals, idx, useFlats, true),
    );
  }

  // Non-7-note scales: map accurately to usable harmonic chords
  if (scaleId === 'major-pentatonic') {
    const parent = getScaleSpec('major');
    const keepDegrees = [0, 1, 2, 4, 5];
    return keepDegrees.map((deg) =>
      buildDiatonicChordFromScaleDegrees(root, parent.intervals, deg, useFlats, true),
    );
  }

  if (scaleId === 'minor-pentatonic') {
    const parent = getScaleSpec('natural-minor');
    const keepDegrees = [0, 2, 3, 4, 6];
    return keepDegrees.map((deg) =>
      buildDiatonicChordFromScaleDegrees(root, parent.intervals, deg, useFlats, true),
    );
  }

  if (scaleId === 'blues') {
    const parent = getScaleSpec('natural-minor');
    const keepDegrees = [0, 2, 3, 4, 6];
    const chords = keepDegrees.map((deg) =>
      buildDiatonicChordFromScaleDegrees(root, parent.intervals, deg, useFlats, true),
    );
    // Add the characteristic b5 diminished passing chord
    const b5Root = normalizePitchClass(root + 6);
    const b5Name = getNoteName(b5Root, useFlats);
    const b5TriadPcs = [b5Root, normalizePitchClass(b5Root + 3), normalizePitchClass(b5Root + 6)];
    const b5SeventhPcs = [...b5TriadPcs, normalizePitchClass(b5Root + 9)];
    const b5Chord: DiatonicChord = {
      degreeIndex: 3,
      roman: '♭v°',
      romanSeventh: '♭v°7',
      rootPitchClass: b5Root,
      rootName: b5Name,
      triadQuality: 'dim',
      triadSymbol: `${b5Name}dim`,
      triadSuffix: 'dim',
      triadPitchClasses: b5TriadPcs,
      triadMidis: buildCompactChordVoicing(b5TriadPcs, b5Root),
      triadNotes: b5TriadPcs.map((pc) => getNoteName(pc, useFlats)),
      seventhQuality: 'dim7',
      seventhSymbol: `${b5Name}dim7`,
      seventhSuffix: 'dim7',
      seventhPitchClasses: b5SeventhPcs,
      seventhMidis: buildCompactChordVoicing(b5SeventhPcs, b5Root),
      seventhNotes: b5SeventhPcs.map((pc) => getNoteName(pc, useFlats)),
      isDiatonicExact: false,
    };
    return [chords[0], chords[1], chords[2], b5Chord, chords[3], chords[4]];
  }

  if (scaleId === 'whole-tone') {
    // Every degree of the whole-tone scale builds an augmented triad and 7#5 chord
    return spec.intervals.map((interval, idx) => {
      const pc = normalizePitchClass(root + interval);
      const name = getNoteName(pc, useFlats);
      const triadPcs = [pc, normalizePitchClass(pc + 4), normalizePitchClass(pc + 8)];
      const seventhPcs = [...triadPcs, normalizePitchClass(pc + 10)];
      return {
        degreeIndex: idx,
        roman: `${MAJOR_ROMAN_BASES[idx % 7]}+`,
        romanSeventh: `${MAJOR_ROMAN_BASES[idx % 7]}+7`,
        rootPitchClass: pc,
        rootName: name,
        triadQuality: 'aug',
        triadSymbol: `${name}aug`,
        triadSuffix: 'aug',
        triadPitchClasses: triadPcs,
        triadMidis: buildCompactChordVoicing(triadPcs, pc),
        triadNotes: triadPcs.map((p) => getNoteName(p, useFlats)),
        seventhQuality: '7#5',
        seventhSymbol: `${name}7♯5`,
        seventhSuffix: '7♯5',
        seventhPitchClasses: seventhPcs,
        seventhMidis: buildCompactChordVoicing(seventhPcs, pc),
        seventhNotes: seventhPcs.map((p) => getNoteName(p, useFlats)),
        isDiatonicExact: true,
      };
    });
  }

  // Diminished (Whole–Half octatonic): alternating dim7 and dominant/minor color on its 8 degrees
  return spec.intervals.map((_, idx) =>
    buildDiatonicChordFromScaleDegrees(root, spec.intervals, idx, useFlats, true),
  );
}

export function resolveProgression(
  rootPitchClass: number,
  scaleId: ScaleId,
  progressionId: ProgressionId,
  chordMode: ChordViewMode = 'triad',
  accidentalMode: AccidentalMode = 'auto',
): ResolvedProgressionStep[] {
  const prog = PROGRESSIONS.find((p) => p.id === progressionId) ?? PROGRESSIONS[0];
  const spec = getScaleSpec(scaleId);
  const sourceScale: ScaleId =
    spec.intervals.length === 7
      ? scaleId
      : prog.preferredScale === 'natural-minor'
        ? 'natural-minor'
        : 'major';

  const chords = buildDiatonicChords(rootPitchClass, sourceScale, accidentalMode);

  return prog.degreeIndices.map((degIdx, stepIndex) => {
    const chord = chords[degIdx % chords.length];
    return {
      stepIndex,
      degreeIndex: degIdx,
      chord,
      symbol: chordMode === 'seventh' ? chord.seventhSymbol : chord.triadSymbol,
      roman: chordMode === 'seventh' ? chord.romanSeventh : chord.roman,
      midis: chordMode === 'seventh' ? chord.seventhMidis : chord.triadMidis,
      notes: chordMode === 'seventh' ? chord.seventhNotes : chord.triadNotes,
    };
  });
}

export function getRelativeMinorPitchClass(majorRootPc: number): number {
  return normalizePitchClass(majorRootPc + 9);
}

export function getRelativeMajorPitchClass(minorRootPc: number): number {
  return normalizePitchClass(minorRootPc + 3);
}

export function getKeySignatureAccidentals(rootPitchClass: number, scaleId: ScaleId): number {
  const pc = normalizePitchClass(rootPitchClass);
  const spec = getScaleSpec(scaleId);
  const targetMajorPc =
    spec.parentMajorOffset !== null
      ? normalizePitchClass(pc - spec.parentMajorOffset)
      : spec.relativeQuality === 'minor'
        ? getRelativeMajorPitchClass(pc)
        : pc;
  const idx = CIRCLE_OF_FIFTHS_ORDER.indexOf(targetMajorPc);
  return idx >= 0 ? CIRCLE_ACCIDENTALS[idx] : 0;
}

export function getKeyRelationships(
  rootPitchClass: number,
  scaleId: ScaleId,
  accidentalMode: AccidentalMode = 'auto',
): KeyRelationships {
  const pc = normalizePitchClass(rootPitchClass);
  const spec = getScaleSpec(scaleId);
  const useFlats = shouldUseFlats(pc, scaleId, accidentalMode);

  const isMajorFamily = spec.relativeQuality === 'major';
  const relativeRootPitchClass = isMajorFamily
    ? getRelativeMinorPitchClass(pc)
    : getRelativeMajorPitchClass(pc);
  const relativeScaleId: ScaleId = isMajorFamily ? 'natural-minor' : 'major';

  const parallelScaleId: ScaleId =
    scaleId === 'major'
      ? 'natural-minor'
      : scaleId === 'natural-minor'
        ? 'major'
        : isMajorFamily
          ? 'natural-minor'
          : 'major';

  const parentMajorPitchClass =
    spec.parentMajorOffset !== null ? normalizePitchClass(pc - spec.parentMajorOffset) : null;

  const dominantPitchClass = normalizePitchClass(pc + 7);
  const subdominantPitchClass = normalizePitchClass(pc + 5);

  const relUseFlats = shouldUseFlats(relativeRootPitchClass, relativeScaleId, accidentalMode);
  const parUseFlats = shouldUseFlats(pc, parallelScaleId, accidentalMode);
  const parentUseFlats =
    parentMajorPitchClass !== null
      ? shouldUseFlats(parentMajorPitchClass, 'major', accidentalMode)
      : useFlats;

  return {
    relativeRootPitchClass,
    relativeScaleId,
    relativeRootName: getNoteName(relativeRootPitchClass, relUseFlats),
    parallelRootPitchClass: pc,
    parallelScaleId,
    parallelRootName: getNoteName(pc, parUseFlats),
    parentMajorPitchClass,
    parentMajorName:
      parentMajorPitchClass !== null ? getNoteName(parentMajorPitchClass, parentUseFlats) : null,
    dominantPitchClass,
    dominantName: getNoteName(dominantPitchClass, useFlats),
    subdominantPitchClass,
    subdominantName: getNoteName(subdominantPitchClass, useFlats),
    keySignatureAccidentals: getKeySignatureAccidentals(pc, scaleId),
  };
}

export function buildCircleOfFifths(useFlatsForEnharmonic = true): CircleOfFifthsSlice[] {
  return CIRCLE_OF_FIFTHS_ORDER.map((majorPc, index) => {
    const minorPc = getRelativeMinorPitchClass(majorPc);
    const accidentals = CIRCLE_ACCIDENTALS[index];
    const preferFlatsMajor = accidentals < 0 || (accidentals === 6 && useFlatsForEnharmonic);
    const preferFlatsMinor = accidentals <= 0;
    return {
      index,
      angleDeg: index * 30,
      majorPitchClass: majorPc,
      minorPitchClass: minorPc,
      majorName: getNoteName(majorPc, preferFlatsMajor),
      minorName: `${getNoteName(minorPc, preferFlatsMinor)}m`,
      accidentals,
      subdominantIndex: (index + 11) % 12,
      dominantIndex: (index + 1) % 12,
    };
  });
}

export function getCircleIndexForKey(rootPitchClass: number, scaleId: ScaleId): number {
  const pc = normalizePitchClass(rootPitchClass);
  const spec = getScaleSpec(scaleId);
  const targetMajorPc =
    spec.parentMajorOffset !== null
      ? normalizePitchClass(pc - spec.parentMajorOffset)
      : spec.relativeQuality === 'minor'
        ? getRelativeMajorPitchClass(pc)
        : pc;
  const idx = CIRCLE_OF_FIFTHS_ORDER.indexOf(targetMajorPc);
  return idx >= 0 ? idx : 0;
}

export function validateTempo(raw: number): ValidationResult<number> {
  if (!Number.isFinite(raw) || raw < MIN_BPM || raw > MAX_BPM) {
    return { ok: false, errorKey: 'errTempoBounds' };
  }
  return { ok: true, value: Math.round(raw) };
}

export function validateVolume(raw: number): ValidationResult<number> {
  if (!Number.isFinite(raw) || raw < MIN_VOLUME_PCT || raw > MAX_VOLUME_PCT) {
    return { ok: false, errorKey: 'errVolumeBounds' };
  }
  return { ok: true, value: Math.round(raw) };
}

export function validateA4Hz(raw: number): ValidationResult<number> {
  if (!Number.isFinite(raw) || raw < MIN_A4_HZ || raw > MAX_A4_HZ) {
    return { ok: false, errorKey: 'errA4Bounds' };
  }
  return { ok: true, value: Math.round(raw) };
}

export function formatSummaryExport(params: {
  rootName: string;
  scaleLabel: string;
  notes: readonly ScaleNote[];
  chords: readonly DiatonicChord[];
  chordMode: ChordViewMode;
  stepFormula: string;
}): string {
  const noteList = params.notes.map((n) => n.name).join(' – ');
  const chordList = params.chords
    .map((c) =>
      params.chordMode === 'seventh'
        ? `${c.romanSeventh}: ${c.seventhSymbol} (${c.seventhNotes.join(' ')})`
        : `${c.roman}: ${c.triadSymbol} (${c.triadNotes.join(' ')})`,
    )
    .join('\n');
  return [
    `${params.rootName} ${params.scaleLabel}`,
    `Formula: ${params.stepFormula}`,
    `Notes: ${noteList}`,
    '',
    chordList,
  ].join('\n');
}
