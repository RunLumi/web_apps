export type EnharmonicPreference = 'sharps' | 'flats';
export type ScaleMode = 'major' | 'minor';
export type ChordQuality = 'major' | 'minor' | 'diminished';
export type SeventhQuality = 'maj7' | 'min7' | 'dom7' | 'm7b5';
export type WheelRing = 'outer' | 'middle' | 'inner';
export type HarmonicFunctionId =
  | 'tonic'
  | 'supertonic'
  | 'mediant'
  | 'subdominant'
  | 'dominant'
  | 'submediant'
  | 'leadingTone'
  | 'subtonic';

export type ProgressionId =
  | 'pop'
  | 'jazz'
  | 'fifties'
  | 'epic'
  | 'minor'
  | 'blues12';

export type ModulationKind =
  | 'relative'
  | 'dominant'
  | 'subdominant'
  | 'supertonic'
  | 'mediant'
  | 'parallel';

export type KeySpelling = {
  majorName: string;
  minorName: string;
  dimName: string;
  accidentalsCount: number;
  accidentalsType: 'none' | 'sharp' | 'flat';
  accidentalsList: readonly string[];
  majorNotes: readonly string[];
  majorPitchClasses: readonly number[];
};

export type CirclePositionDef = {
  index: number;
  sharps: KeySpelling;
  flats: KeySpelling;
  isEnharmonicSplit: boolean;
};

export type DiatonicChord = {
  degree: number; // 1..7
  roman: string;
  romanSeventh: string;
  functionId: HarmonicFunctionId;
  root: string;
  symbol: string;
  seventhSymbol: string;
  quality: ChordQuality;
  seventhQuality: SeventhQuality;
  triadNotes: string[];
  triadMidi: number[];
  seventhNotes: string[];
  seventhMidi: number[];
  wheelIndex: number;
  wheelRing: WheelRing;
  pitchClasses: number[];
  seventhPitchClasses: number[];
};

export type BorrowedSourceKind = 'parallelMajor' | 'parallelMinor' | 'harmonicMinor';

export type BorrowedChord = {
  roman: string;
  symbol: string;
  quality: ChordQuality | 'dominant7';
  sourceKind: BorrowedSourceKind;
  sourceKeyLabel: string;
  notes: string[];
  midi: number[];
  pitchClasses: number[];
};

export type ModulationSuggestion = {
  kind: ModulationKind;
  targetPosition: number;
  targetMode: ScaleMode;
  keyLabel: string;
  accidentalsLabel: string;
  sharedNotesCount: number;
};

export type ProgressionDef = {
  id: ProgressionId;
  numeralsLabel: string;
  useSeventh: boolean;
  isBlues: boolean;
  bars: number;
  modeContext: 'major' | 'minor';
  degrees: readonly number[]; // 0-indexed into the context's diatonic chords
};

export type ResolvedProgressionStep = {
  stepIndex: number;
  barNumber: number;
  degree: number;
  roman: string;
  symbol: string;
  notes: string[];
  midi: number[];
  pitchClasses: number[];
  wheelIndex: number | null;
  wheelRing: WheelRing | null;
};

export type KeyAnalysis = {
  position: number;
  mode: ScaleMode;
  enharmonic: EnharmonicPreference;
  tonicName: string;
  keyLabel: string;
  relativeKeyLabel: string;
  relativeMode: ScaleMode;
  parallelKeyLabel: string;
  parallelMode: ScaleMode;
  accidentalsCount: number;
  accidentalsType: 'none' | 'sharp' | 'flat';
  accidentalsBadge: string;
  accidentalsList: string[];
  scaleNotes: string[];
  scalePitchClasses: number[];
  scaleMidi: number[];
  diatonicChords: DiatonicChord[];
  borrowedChords: BorrowedChord[];
  modulations: ModulationSuggestion[];
  wedgePositions: number[]; // [IV, I, V] indices on the wheel
  dimWheelIndex: number;
};

export type PianoKeyGeometry = {
  midi: number;
  pitchClass: number;
  isBlack: boolean;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Point2D = {
  x: number;
  y: number;
};

export const MIN_BPM = 40;
export const MAX_BPM = 200;
export const DEFAULT_BPM = 100;
export const DEFAULT_VOLUME_PCT = 70;
export const MIN_VOLUME_PCT = 0;
export const MAX_VOLUME_PCT = 100;
export const CIRCLE_COUNT = 12;

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
const NATURAL_PCS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] as const;
const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

export const CIRCLE_POSITIONS: readonly CirclePositionDef[] = [
  {
    index: 0,
    isEnharmonicSplit: false,
    sharps: {
      majorName: 'C',
      minorName: 'Am',
      dimName: 'B°',
      accidentalsCount: 0,
      accidentalsType: 'none',
      accidentalsList: [],
      majorNotes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
      majorPitchClasses: [0, 2, 4, 5, 7, 9, 11],
    },
    flats: {
      majorName: 'C',
      minorName: 'Am',
      dimName: 'B°',
      accidentalsCount: 0,
      accidentalsType: 'none',
      accidentalsList: [],
      majorNotes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
      majorPitchClasses: [0, 2, 4, 5, 7, 9, 11],
    },
  },
  {
    index: 1,
    isEnharmonicSplit: false,
    sharps: {
      majorName: 'G',
      minorName: 'Em',
      dimName: 'F♯°',
      accidentalsCount: 1,
      accidentalsType: 'sharp',
      accidentalsList: ['F♯'],
      majorNotes: ['G', 'A', 'B', 'C', 'D', 'E', 'F♯'],
      majorPitchClasses: [7, 9, 11, 0, 2, 4, 6],
    },
    flats: {
      majorName: 'G',
      minorName: 'Em',
      dimName: 'F♯°',
      accidentalsCount: 1,
      accidentalsType: 'sharp',
      accidentalsList: ['F♯'],
      majorNotes: ['G', 'A', 'B', 'C', 'D', 'E', 'F♯'],
      majorPitchClasses: [7, 9, 11, 0, 2, 4, 6],
    },
  },
  {
    index: 2,
    isEnharmonicSplit: false,
    sharps: {
      majorName: 'D',
      minorName: 'Bm',
      dimName: 'C♯°',
      accidentalsCount: 2,
      accidentalsType: 'sharp',
      accidentalsList: ['F♯', 'C♯'],
      majorNotes: ['D', 'E', 'F♯', 'G', 'A', 'B', 'C♯'],
      majorPitchClasses: [2, 4, 6, 7, 9, 11, 1],
    },
    flats: {
      majorName: 'D',
      minorName: 'Bm',
      dimName: 'C♯°',
      accidentalsCount: 2,
      accidentalsType: 'sharp',
      accidentalsList: ['F♯', 'C♯'],
      majorNotes: ['D', 'E', 'F♯', 'G', 'A', 'B', 'C♯'],
      majorPitchClasses: [2, 4, 6, 7, 9, 11, 1],
    },
  },
  {
    index: 3,
    isEnharmonicSplit: false,
    sharps: {
      majorName: 'A',
      minorName: 'F♯m',
      dimName: 'G♯°',
      accidentalsCount: 3,
      accidentalsType: 'sharp',
      accidentalsList: ['F♯', 'C♯', 'G♯'],
      majorNotes: ['A', 'B', 'C♯', 'D', 'E', 'F♯', 'G♯'],
      majorPitchClasses: [9, 11, 1, 2, 4, 6, 8],
    },
    flats: {
      majorName: 'A',
      minorName: 'F♯m',
      dimName: 'G♯°',
      accidentalsCount: 3,
      accidentalsType: 'sharp',
      accidentalsList: ['F♯', 'C♯', 'G♯'],
      majorNotes: ['A', 'B', 'C♯', 'D', 'E', 'F♯', 'G♯'],
      majorPitchClasses: [9, 11, 1, 2, 4, 6, 8],
    },
  },
  {
    index: 4,
    isEnharmonicSplit: false,
    sharps: {
      majorName: 'E',
      minorName: 'C♯m',
      dimName: 'D♯°',
      accidentalsCount: 4,
      accidentalsType: 'sharp',
      accidentalsList: ['F♯', 'C♯', 'G♯', 'D♯'],
      majorNotes: ['E', 'F♯', 'G♯', 'A', 'B', 'C♯', 'D♯'],
      majorPitchClasses: [4, 6, 8, 9, 11, 1, 3],
    },
    flats: {
      majorName: 'E',
      minorName: 'C♯m',
      dimName: 'D♯°',
      accidentalsCount: 4,
      accidentalsType: 'sharp',
      accidentalsList: ['F♯', 'C♯', 'G♯', 'D♯'],
      majorNotes: ['E', 'F♯', 'G♯', 'A', 'B', 'C♯', 'D♯'],
      majorPitchClasses: [4, 6, 8, 9, 11, 1, 3],
    },
  },
  {
    index: 5,
    isEnharmonicSplit: true,
    sharps: {
      majorName: 'B',
      minorName: 'G♯m',
      dimName: 'A♯°',
      accidentalsCount: 5,
      accidentalsType: 'sharp',
      accidentalsList: ['F♯', 'C♯', 'G♯', 'D♯', 'A♯'],
      majorNotes: ['B', 'C♯', 'D♯', 'E', 'F♯', 'G♯', 'A♯'],
      majorPitchClasses: [11, 1, 3, 4, 6, 8, 10],
    },
    flats: {
      majorName: 'C♭',
      minorName: 'A♭m',
      dimName: 'B♭°',
      accidentalsCount: 7,
      accidentalsType: 'flat',
      accidentalsList: ['B♭', 'E♭', 'A♭', 'D♭', 'G♭', 'C♭', 'F♭'],
      majorNotes: ['C♭', 'D♭', 'E♭', 'F♭', 'G♭', 'A♭', 'B♭'],
      majorPitchClasses: [11, 1, 3, 4, 6, 8, 10],
    },
  },
  {
    index: 6,
    isEnharmonicSplit: true,
    sharps: {
      majorName: 'F♯',
      minorName: 'D♯m',
      dimName: 'E♯°',
      accidentalsCount: 6,
      accidentalsType: 'sharp',
      accidentalsList: ['F♯', 'C♯', 'G♯', 'D♯', 'A♯', 'E♯'],
      majorNotes: ['F♯', 'G♯', 'A♯', 'B', 'C♯', 'D♯', 'E♯'],
      majorPitchClasses: [6, 8, 10, 11, 1, 3, 5],
    },
    flats: {
      majorName: 'G♭',
      minorName: 'E♭m',
      dimName: 'F°',
      accidentalsCount: 6,
      accidentalsType: 'flat',
      accidentalsList: ['B♭', 'E♭', 'A♭', 'D♭', 'G♭', 'C♭'],
      majorNotes: ['G♭', 'A♭', 'B♭', 'C♭', 'D♭', 'E♭', 'F'],
      majorPitchClasses: [6, 8, 10, 11, 1, 3, 5],
    },
  },
  {
    index: 7,
    isEnharmonicSplit: true,
    sharps: {
      majorName: 'C♯',
      minorName: 'A♯m',
      dimName: 'B♯°',
      accidentalsCount: 7,
      accidentalsType: 'sharp',
      accidentalsList: ['F♯', 'C♯', 'G♯', 'D♯', 'A♯', 'E♯', 'B♯'],
      majorNotes: ['C♯', 'D♯', 'E♯', 'F♯', 'G♯', 'A♯', 'B♯'],
      majorPitchClasses: [1, 3, 5, 6, 8, 10, 0],
    },
    flats: {
      majorName: 'D♭',
      minorName: 'B♭m',
      dimName: 'C°',
      accidentalsCount: 5,
      accidentalsType: 'flat',
      accidentalsList: ['B♭', 'E♭', 'A♭', 'D♭', 'G♭'],
      majorNotes: ['D♭', 'E♭', 'F', 'G♭', 'A♭', 'B♭', 'C'],
      majorPitchClasses: [1, 3, 5, 6, 8, 10, 0],
    },
  },
  {
    index: 8,
    isEnharmonicSplit: false,
    sharps: {
      majorName: 'A♭',
      minorName: 'Fm',
      dimName: 'G°',
      accidentalsCount: 4,
      accidentalsType: 'flat',
      accidentalsList: ['B♭', 'E♭', 'A♭', 'D♭'],
      majorNotes: ['A♭', 'B♭', 'C', 'D♭', 'E♭', 'F', 'G'],
      majorPitchClasses: [8, 10, 0, 1, 3, 5, 7],
    },
    flats: {
      majorName: 'A♭',
      minorName: 'Fm',
      dimName: 'G°',
      accidentalsCount: 4,
      accidentalsType: 'flat',
      accidentalsList: ['B♭', 'E♭', 'A♭', 'D♭'],
      majorNotes: ['A♭', 'B♭', 'C', 'D♭', 'E♭', 'F', 'G'],
      majorPitchClasses: [8, 10, 0, 1, 3, 5, 7],
    },
  },
  {
    index: 9,
    isEnharmonicSplit: false,
    sharps: {
      majorName: 'E♭',
      minorName: 'Cm',
      dimName: 'D°',
      accidentalsCount: 3,
      accidentalsType: 'flat',
      accidentalsList: ['B♭', 'E♭', 'A♭'],
      majorNotes: ['E♭', 'F', 'G', 'A♭', 'B♭', 'C', 'D'],
      majorPitchClasses: [3, 5, 7, 8, 10, 0, 2],
    },
    flats: {
      majorName: 'E♭',
      minorName: 'Cm',
      dimName: 'D°',
      accidentalsCount: 3,
      accidentalsType: 'flat',
      accidentalsList: ['B♭', 'E♭', 'A♭'],
      majorNotes: ['E♭', 'F', 'G', 'A♭', 'B♭', 'C', 'D'],
      majorPitchClasses: [3, 5, 7, 8, 10, 0, 2],
    },
  },
  {
    index: 10,
    isEnharmonicSplit: false,
    sharps: {
      majorName: 'B♭',
      minorName: 'Gm',
      dimName: 'A°',
      accidentalsCount: 2,
      accidentalsType: 'flat',
      accidentalsList: ['B♭', 'E♭'],
      majorNotes: ['B♭', 'C', 'D', 'E♭', 'F', 'G', 'A'],
      majorPitchClasses: [10, 0, 2, 3, 5, 7, 9],
    },
    flats: {
      majorName: 'B♭',
      minorName: 'Gm',
      dimName: 'A°',
      accidentalsCount: 2,
      accidentalsType: 'flat',
      accidentalsList: ['B♭', 'E♭'],
      majorNotes: ['B♭', 'C', 'D', 'E♭', 'F', 'G', 'A'],
      majorPitchClasses: [10, 0, 2, 3, 5, 7, 9],
    },
  },
  {
    index: 11,
    isEnharmonicSplit: false,
    sharps: {
      majorName: 'F',
      minorName: 'Dm',
      dimName: 'E°',
      accidentalsCount: 1,
      accidentalsType: 'flat',
      accidentalsList: ['B♭'],
      majorNotes: ['F', 'G', 'A', 'B♭', 'C', 'D', 'E'],
      majorPitchClasses: [5, 7, 9, 10, 0, 2, 4],
    },
    flats: {
      majorName: 'F',
      minorName: 'Dm',
      dimName: 'E°',
      accidentalsCount: 1,
      accidentalsType: 'flat',
      accidentalsList: ['B♭'],
      majorNotes: ['F', 'G', 'A', 'B♭', 'C', 'D', 'E'],
      majorPitchClasses: [5, 7, 9, 10, 0, 2, 4],
    },
  },
];

export const PROGRESSIONS: readonly ProgressionDef[] = [
  {
    id: 'pop',
    numeralsLabel: 'I–V–vi–IV',
    useSeventh: false,
    isBlues: false,
    bars: 4,
    modeContext: 'major',
    degrees: [0, 4, 5, 3],
  },
  {
    id: 'jazz',
    numeralsLabel: 'ii–V–I',
    useSeventh: true,
    isBlues: false,
    bars: 3,
    modeContext: 'major',
    degrees: [1, 4, 0],
  },
  {
    id: 'fifties',
    numeralsLabel: 'I–vi–IV–V',
    useSeventh: false,
    isBlues: false,
    bars: 4,
    modeContext: 'major',
    degrees: [0, 5, 3, 4],
  },
  {
    id: 'epic',
    numeralsLabel: 'vi–IV–I–V',
    useSeventh: false,
    isBlues: false,
    bars: 4,
    modeContext: 'major',
    degrees: [5, 3, 0, 4],
  },
  {
    id: 'minor',
    numeralsLabel: 'i–VI–III–VII',
    useSeventh: false,
    isBlues: false,
    bars: 4,
    modeContext: 'minor',
    degrees: [0, 5, 2, 6],
  },
  {
    id: 'blues12',
    numeralsLabel: 'I7–IV7–V7 (12-bar)',
    useSeventh: true,
    isBlues: true,
    bars: 12,
    modeContext: 'major',
    degrees: [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4],
  },
];

const MAJOR_ROMANS = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'] as const;
const MAJOR_SEVENTH_ROMANS = ['Imaj7', 'ii7', 'iii7', 'IVmaj7', 'V7', 'vi7', 'viiø7'] as const;
const MAJOR_QUALITIES: readonly ChordQuality[] = ['major', 'minor', 'minor', 'major', 'major', 'minor', 'diminished'];
const MAJOR_SEVENTH_QUALITIES: readonly SeventhQuality[] = ['maj7', 'min7', 'min7', 'maj7', 'dom7', 'min7', 'm7b5'];
const MAJOR_FUNCTIONS: readonly HarmonicFunctionId[] = [
  'tonic',
  'supertonic',
  'mediant',
  'subdominant',
  'dominant',
  'submediant',
  'leadingTone',
];

const MINOR_ROMANS = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'] as const;
const MINOR_SEVENTH_ROMANS = ['i7', 'iiø7', 'IIImaj7', 'iv7', 'v7', 'VImaj7', 'VII7'] as const;
const MINOR_QUALITIES: readonly ChordQuality[] = ['minor', 'diminished', 'major', 'minor', 'minor', 'major', 'major'];
const MINOR_SEVENTH_QUALITIES: readonly SeventhQuality[] = ['min7', 'm7b5', 'maj7', 'min7', 'min7', 'maj7', 'dom7'];
const MINOR_FUNCTIONS: readonly HarmonicFunctionId[] = [
  'tonic',
  'supertonic',
  'mediant',
  'subdominant',
  'dominant',
  'submediant',
  'subtonic',
];

export function wrapCircleIndex(index: number): number {
  const n = Math.trunc(index);
  return ((n % CIRCLE_COUNT) + CIRCLE_COUNT) % CIRCLE_COUNT;
}

export function clampBpm(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_BPM;
  return Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(value)));
}

export function isValidBpm(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_BPM && value <= MAX_BPM;
}

export function getKeySpelling(position: number, enharmonic: EnharmonicPreference): KeySpelling {
  const def = CIRCLE_POSITIONS[wrapCircleIndex(position)];
  return enharmonic === 'sharps' ? def.sharps : def.flats;
}

export function formatAccidentalsBadge(count: number, type: 'none' | 'sharp' | 'flat'): string {
  if (count === 0 || type === 'none') return '0';
  return `${count}${type === 'sharp' ? '♯' : '♭'}`;
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function chordSuffix(quality: ChordQuality): string {
  if (quality === 'minor') return 'm';
  if (quality === 'diminished') return '°';
  return '';
}

export function seventhSuffix(quality: SeventhQuality): string {
  if (quality === 'maj7') return 'maj7';
  if (quality === 'min7') return 'm7';
  if (quality === 'dom7') return '7';
  return 'm7♭5';
}

function spellPitchOnLetter(letter: string, targetPc: number, fallbackPref: EnharmonicPreference): string {
  const basePc = NATURAL_PCS[letter];
  if (basePc === undefined) {
    return fallbackPref === 'sharps' ? SHARP_NAMES[targetPc % 12] : FLAT_NAMES[targetPc % 12];
  }
  const diff = ((targetPc - basePc) + 18) % 12 - 6; // -6..+5
  if (diff === 0) return letter;
  if (diff === 1) return `${letter}♯`;
  if (diff === -1) return `${letter}♭`;
  if (diff === 2) return `${letter}𝄪`;
  if (diff === -2) return `${letter}𝄫`;
  return fallbackPref === 'sharps' ? SHARP_NAMES[targetPc % 12] : FLAT_NAMES[targetPc % 12];
}

function shiftLetter(letter: string, steps: number): string {
  const idx = LETTERS.indexOf(letter as (typeof LETTERS)[number]);
  if (idx < 0) return 'C';
  return LETTERS[(idx + steps + 7) % 7];
}

function rootLetterOf(noteName: string): string {
  return noteName.charAt(0).toUpperCase();
}

function buildAscendingMidi(pitchClasses: readonly number[], baseOctave = 4): number[] {
  if (pitchClasses.length === 0) return [];
  const start = baseOctave * 12 + 12 + pitchClasses[0]; // C4 = 60
  const result: number[] = [start];
  for (let i = 1; i < pitchClasses.length; i++) {
    let candidate = result[i - 1] + 1;
    while (candidate % 12 !== pitchClasses[i]) {
      candidate += 1;
    }
    result.push(candidate);
  }
  return result;
}

function buildChordFromRoot(
  rootNote: string,
  rootPc: number,
  intervals: readonly number[],
  fallbackPref: EnharmonicPreference,
  baseOctave = 4,
): { notes: string[]; pitchClasses: number[]; midi: number[] } {
  const letter0 = rootLetterOf(rootNote);
  const notes: string[] = [rootNote];
  const pitchClasses: number[] = [rootPc % 12];
  for (let i = 1; i < intervals.length; i++) {
    const pc = (rootPc + intervals[i]) % 12;
    const letterStep = i * 2; // tertian stacking: 1, 3, 5, 7
    const letter = shiftLetter(letter0, letterStep);
    notes.push(spellPitchOnLetter(letter, pc, fallbackPref));
    pitchClasses.push(pc);
  }
  return {
    notes,
    pitchClasses,
    midi: buildAscendingMidi(pitchClasses, baseOctave),
  };
}

function rotateArray<T>(arr: readonly T[], start: number): T[] {
  const len = arr.length;
  const out: T[] = [];
  for (let i = 0; i < len; i++) {
    out.push(arr[(start + i) % len]);
  }
  return out;
}

function countSharedPitchClasses(a: readonly number[], b: readonly number[]): number {
  const setA = new Set(a.map((x) => ((x % 12) + 12) % 12));
  let count = 0;
  for (const pc of new Set(b.map((x) => ((x % 12) + 12) % 12))) {
    if (setA.has(pc)) count += 1;
  }
  return count;
}

function findParallelPosition(tonicPc: number, targetMode: ScaleMode, enharmonic: EnharmonicPreference): number {
  for (let i = 0; i < CIRCLE_COUNT; i++) {
    const sp = getKeySpelling(i, enharmonic);
    const pc = targetMode === 'major' ? sp.majorPitchClasses[0] : sp.majorPitchClasses[5];
    if (pc === tonicPc) return i;
  }
  return 0;
}

function buildDiatonicWheelTarget(
  majorPos: number,
  mode: ScaleMode,
  degreeIndex: number,
): { wheelIndex: number; wheelRing: WheelRing } {
  const p = wrapCircleIndex(majorPos);
  const sub = wrapCircleIndex(p - 1);
  const dom = wrapCircleIndex(p + 1);
  if (mode === 'major') {
    const map: { wheelIndex: number; wheelRing: WheelRing }[] = [
      { wheelIndex: p, wheelRing: 'outer' }, // I
      { wheelIndex: sub, wheelRing: 'middle' }, // ii
      { wheelIndex: dom, wheelRing: 'middle' }, // iii
      { wheelIndex: sub, wheelRing: 'outer' }, // IV
      { wheelIndex: dom, wheelRing: 'outer' }, // V
      { wheelIndex: p, wheelRing: 'middle' }, // vi
      { wheelIndex: p, wheelRing: 'inner' }, // vii°
    ];
    return map[degreeIndex];
  }
  const map: { wheelIndex: number; wheelRing: WheelRing }[] = [
    { wheelIndex: p, wheelRing: 'middle' }, // i
    { wheelIndex: p, wheelRing: 'inner' }, // ii°
    { wheelIndex: p, wheelRing: 'outer' }, // III
    { wheelIndex: sub, wheelRing: 'middle' }, // iv
    { wheelIndex: dom, wheelRing: 'middle' }, // v
    { wheelIndex: sub, wheelRing: 'outer' }, // VI
    { wheelIndex: dom, wheelRing: 'outer' }, // VII
  ];
  return map[degreeIndex];
}

function buildBorrowedChords(
  majorNotes: readonly string[],
  majorPcs: readonly number[],
  mode: ScaleMode,
  enharmonic: EnharmonicPreference,
  tonicPc: number,
): BorrowedChord[] {
  const parallelMode: ScaleMode = mode === 'major' ? 'minor' : 'major';
  const parallelPos = findParallelPosition(tonicPc, parallelMode, enharmonic);
  const parallelSpelling = getKeySpelling(parallelPos, enharmonic);
  const sourceKeyLabel =
    parallelMode === 'major' ? parallelSpelling.majorName : parallelSpelling.minorName;
  const fallbackPref: EnharmonicPreference =
    parallelSpelling.accidentalsType === 'sharp' ? 'sharps' : parallelSpelling.accidentalsType === 'flat' ? 'flats' : enharmonic;

  if (mode === 'major') {
    const tonicName = majorNotes[0];
    const tonicLetter = rootLetterOf(tonicName);
    const specs: { roman: string; degreeStep: number; rootOffset: number; quality: ChordQuality; intervals: number[] }[] = [
      { roman: 'ii°', degreeStep: 1, rootOffset: 2, quality: 'diminished', intervals: [0, 3, 6] },
      { roman: '♭III', degreeStep: 2, rootOffset: 3, quality: 'major', intervals: [0, 4, 7] },
      { roman: 'iv', degreeStep: 3, rootOffset: 5, quality: 'minor', intervals: [0, 3, 7] },
      { roman: '♭VI', degreeStep: 5, rootOffset: 8, quality: 'major', intervals: [0, 4, 7] },
      { roman: '♭VII', degreeStep: 6, rootOffset: 10, quality: 'major', intervals: [0, 4, 7] },
    ];
    return specs.map((spec) => {
      const rootPc = (tonicPc + spec.rootOffset) % 12;
      const rootName = spellPitchOnLetter(shiftLetter(tonicLetter, spec.degreeStep), rootPc, fallbackPref);
      const built = buildChordFromRoot(rootName, rootPc, spec.intervals, fallbackPref, 4);
      return {
        roman: spec.roman,
        symbol: `${rootName}${chordSuffix(spec.quality)}`,
        quality: spec.quality,
        sourceKind: 'parallelMinor',
        sourceKeyLabel,
        notes: built.notes,
        midi: built.midi,
        pitchClasses: built.pitchClasses,
      };
    });
  }

  // Minor mode: borrowed from parallel major + harmonic minor dominant V
  const minorTonicName = majorNotes[5];
  const minorTonicLetter = rootLetterOf(minorTonicName);
  const specs: {
    roman: string;
    degreeStep: number;
    rootOffset: number;
    quality: ChordQuality | 'dominant7';
    intervals: number[];
    sourceKind: BorrowedSourceKind;
    source: string;
  }[] = [
    { roman: 'I', degreeStep: 0, rootOffset: 0, quality: 'major', intervals: [0, 4, 7], sourceKind: 'parallelMajor', source: sourceKeyLabel },
    { roman: 'II', degreeStep: 1, rootOffset: 2, quality: 'major', intervals: [0, 4, 7], sourceKind: 'parallelMajor', source: sourceKeyLabel },
    { roman: 'IV', degreeStep: 3, rootOffset: 5, quality: 'major', intervals: [0, 4, 7], sourceKind: 'parallelMajor', source: sourceKeyLabel },
    { roman: 'V', degreeStep: 4, rootOffset: 7, quality: 'major', intervals: [0, 4, 7], sourceKind: 'harmonicMinor', source: `${minorTonicName}m` },
    { roman: 'V7', degreeStep: 4, rootOffset: 7, quality: 'dominant7', intervals: [0, 4, 7, 10], sourceKind: 'harmonicMinor', source: `${minorTonicName}m` },
  ];
  // Avoid unused parameter lint warning
  void majorPcs;
  return specs.map((spec) => {
    const rootPc = (tonicPc + spec.rootOffset) % 12;
    const rootName = spellPitchOnLetter(shiftLetter(minorTonicLetter, spec.degreeStep), rootPc, fallbackPref);
    const built = buildChordFromRoot(rootName, rootPc, spec.intervals, fallbackPref, 4);
    const suffix = spec.quality === 'dominant7' ? '7' : chordSuffix(spec.quality);
    return {
      roman: spec.roman,
      symbol: `${rootName}${suffix}`,
      quality: spec.quality,
      sourceKind: spec.sourceKind,
      sourceKeyLabel: spec.source,
      notes: built.notes,
      midi: built.midi,
      pitchClasses: built.pitchClasses,
    };
  });
}

export function analyzeKey(
  position: number,
  mode: ScaleMode,
  enharmonic: EnharmonicPreference,
): KeyAnalysis {
  const pos = wrapCircleIndex(position);
  const spelling = getKeySpelling(pos, enharmonic);
  const accidentalsBadge = formatAccidentalsBadge(spelling.accidentalsCount, spelling.accidentalsType);

  const scaleNotes =
    mode === 'major' ? [...spelling.majorNotes] : rotateArray(spelling.majorNotes, 5);
  const scalePitchClasses =
    mode === 'major'
      ? [...spelling.majorPitchClasses]
      : rotateArray(spelling.majorPitchClasses, 5);

  const tonicName = scaleNotes[0];
  const tonicPc = scalePitchClasses[0];
  const keyLabel = mode === 'major' ? spelling.majorName : spelling.minorName;
  const relativeMode: ScaleMode = mode === 'major' ? 'minor' : 'major';
  const relativeKeyLabel = mode === 'major' ? spelling.minorName : spelling.majorName;

  const parallelMode: ScaleMode = mode === 'major' ? 'minor' : 'major';
  const parallelPos = findParallelPosition(tonicPc, parallelMode, enharmonic);
  const parallelSpelling = getKeySpelling(parallelPos, enharmonic);
  const parallelKeyLabel =
    parallelMode === 'major' ? parallelSpelling.majorName : parallelSpelling.minorName;
  const parallelPcs =
    parallelMode === 'major'
      ? [...parallelSpelling.majorPitchClasses]
      : rotateArray(parallelSpelling.majorPitchClasses, 5);

  const scaleMidi = [...buildAscendingMidi(scalePitchClasses, 4), buildAscendingMidi(scalePitchClasses, 4)[0] + 12];

  const romans = mode === 'major' ? MAJOR_ROMANS : MINOR_ROMANS;
  const seventhRomans = mode === 'major' ? MAJOR_SEVENTH_ROMANS : MINOR_SEVENTH_ROMANS;
  const qualities = mode === 'major' ? MAJOR_QUALITIES : MINOR_QUALITIES;
  const seventhQualities = mode === 'major' ? MAJOR_SEVENTH_QUALITIES : MINOR_SEVENTH_QUALITIES;
  const functions = mode === 'major' ? MAJOR_FUNCTIONS : MINOR_FUNCTIONS;

  const diatonicChords: DiatonicChord[] = [];
  for (let d = 0; d < 7; d++) {
    const triadNotes = [scaleNotes[d], scaleNotes[(d + 2) % 7], scaleNotes[(d + 4) % 7]];
    const triadPcs = [
      scalePitchClasses[d],
      scalePitchClasses[(d + 2) % 7],
      scalePitchClasses[(d + 4) % 7],
    ];
    const seventhNotes = [...triadNotes, scaleNotes[(d + 6) % 7]];
    const seventhPcs = [...triadPcs, scalePitchClasses[(d + 6) % 7]];
    const target = buildDiatonicWheelTarget(pos, mode, d);

    diatonicChords.push({
      degree: d + 1,
      roman: romans[d],
      romanSeventh: seventhRomans[d],
      functionId: functions[d],
      root: triadNotes[0],
      symbol: `${triadNotes[0]}${chordSuffix(qualities[d])}`,
      seventhSymbol: `${triadNotes[0]}${seventhSuffix(seventhQualities[d])}`,
      quality: qualities[d],
      seventhQuality: seventhQualities[d],
      triadNotes,
      triadMidi: buildAscendingMidi(triadPcs, 4),
      seventhNotes,
      seventhMidi: buildAscendingMidi(seventhPcs, 4),
      wheelIndex: target.wheelIndex,
      wheelRing: target.wheelRing,
      pitchClasses: triadPcs,
      seventhPitchClasses: seventhPcs,
    });
  }

  const borrowedChords = buildBorrowedChords(
    spelling.majorNotes,
    spelling.majorPitchClasses,
    mode,
    enharmonic,
    tonicPc,
  );

  // Close-key modulation suggestions (computed directly from pitch-class sets)
  const domPos = wrapCircleIndex(pos + 1);
  const subPos = wrapCircleIndex(pos - 1);
  const domSp = getKeySpelling(domPos, enharmonic);
  const subSp = getKeySpelling(subPos, enharmonic);

  const pcsFor = (sp: KeySpelling, m: ScaleMode): number[] =>
    m === 'major' ? [...sp.majorPitchClasses] : rotateArray(sp.majorPitchClasses, 5);

  const modulations: ModulationSuggestion[] = [
    {
      kind: 'relative',
      targetPosition: pos,
      targetMode: relativeMode,
      keyLabel: relativeKeyLabel,
      accidentalsLabel: accidentalsBadge,
      sharedNotesCount: countSharedPitchClasses(scalePitchClasses, pcsFor(spelling, relativeMode)),
    },
    {
      kind: 'dominant',
      targetPosition: domPos,
      targetMode: mode,
      keyLabel: mode === 'major' ? domSp.majorName : domSp.minorName,
      accidentalsLabel: formatAccidentalsBadge(domSp.accidentalsCount, domSp.accidentalsType),
      sharedNotesCount: countSharedPitchClasses(scalePitchClasses, pcsFor(domSp, mode)),
    },
    {
      kind: 'subdominant',
      targetPosition: subPos,
      targetMode: mode,
      keyLabel: mode === 'major' ? subSp.majorName : subSp.minorName,
      accidentalsLabel: formatAccidentalsBadge(subSp.accidentalsCount, subSp.accidentalsType),
      sharedNotesCount: countSharedPitchClasses(scalePitchClasses, pcsFor(subSp, mode)),
    },
    {
      kind: mode === 'major' ? 'supertonic' : 'mediant',
      targetPosition: subPos,
      targetMode: relativeMode,
      keyLabel: mode === 'major' ? subSp.minorName : subSp.majorName,
      accidentalsLabel: formatAccidentalsBadge(subSp.accidentalsCount, subSp.accidentalsType),
      sharedNotesCount: countSharedPitchClasses(scalePitchClasses, pcsFor(subSp, relativeMode)),
    },
    {
      kind: mode === 'major' ? 'mediant' : 'dominant',
      targetPosition: domPos,
      targetMode: relativeMode,
      keyLabel: mode === 'major' ? domSp.minorName : domSp.majorName,
      accidentalsLabel: formatAccidentalsBadge(domSp.accidentalsCount, domSp.accidentalsType),
      sharedNotesCount: countSharedPitchClasses(scalePitchClasses, pcsFor(domSp, relativeMode)),
    },
    {
      kind: 'parallel',
      targetPosition: parallelPos,
      targetMode: parallelMode,
      keyLabel: parallelKeyLabel,
      accidentalsLabel: formatAccidentalsBadge(
        parallelSpelling.accidentalsCount,
        parallelSpelling.accidentalsType,
      ),
      sharedNotesCount: countSharedPitchClasses(scalePitchClasses, parallelPcs),
    },
  ];

  return {
    position: pos,
    mode,
    enharmonic,
    tonicName,
    keyLabel,
    relativeKeyLabel,
    relativeMode,
    parallelKeyLabel,
    parallelMode,
    accidentalsCount: spelling.accidentalsCount,
    accidentalsType: spelling.accidentalsType,
    accidentalsBadge,
    accidentalsList: [...spelling.accidentalsList],
    scaleNotes,
    scalePitchClasses,
    scaleMidi,
    diatonicChords,
    borrowedChords,
    modulations,
    wedgePositions: [subPos, pos, domPos],
    dimWheelIndex: pos,
  };
}

export function resolveProgression(
  analysis: KeyAnalysis,
  progressionId: ProgressionId,
): ResolvedProgressionStep[] {
  const def = PROGRESSIONS.find((p) => p.id === progressionId) ?? PROGRESSIONS[0];
  const sourceAnalysis =
    def.modeContext === analysis.mode
      ? analysis
      : analyzeKey(analysis.position, def.modeContext, analysis.enharmonic);

  const fallbackPref: EnharmonicPreference =
    sourceAnalysis.accidentalsType === 'sharp'
      ? 'sharps'
      : sourceAnalysis.accidentalsType === 'flat'
        ? 'flats'
        : analysis.enharmonic;

  return def.degrees.map((degreeIndex, idx) => {
    const chord = sourceAnalysis.diatonicChords[degreeIndex];
    if (def.isBlues) {
      // Dominant 7th voicing on I7, IV7, V7
      const rootPc = chord.pitchClasses[0];
      const built = buildChordFromRoot(chord.root, rootPc, [0, 4, 7, 10], fallbackPref, 4);
      const romanBase = degreeIndex === 0 ? 'I7' : degreeIndex === 3 ? 'IV7' : 'V7';
      return {
        stepIndex: idx,
        barNumber: idx + 1,
        degree: chord.degree,
        roman: romanBase,
        symbol: `${chord.root}7`,
        notes: built.notes,
        midi: built.midi,
        pitchClasses: built.pitchClasses,
        wheelIndex: chord.wheelIndex,
        wheelRing: chord.wheelRing,
      };
    }

    const useSeventh = def.useSeventh;
    return {
      stepIndex: idx,
      barNumber: idx + 1,
      degree: chord.degree,
      roman: useSeventh ? chord.romanSeventh : chord.roman,
      symbol: useSeventh ? chord.seventhSymbol : chord.symbol,
      notes: useSeventh ? [...chord.seventhNotes] : [...chord.triadNotes],
      midi: useSeventh ? [...chord.seventhMidi] : [...chord.triadMidi],
      pitchClasses: useSeventh ? [...chord.seventhPitchClasses] : [...chord.pitchClasses],
      wheelIndex: chord.wheelIndex,
      wheelRing: chord.wheelRing,
    };
  });
}

export function polarPoint(cx: number, cy: number, radius: number, angleDeg: number): Point2D {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

export function annularWedgePath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
): string {
  const p1 = polarPoint(cx, cy, outerR, startDeg);
  const p2 = polarPoint(cx, cy, outerR, endDeg);
  const p3 = polarPoint(cx, cy, innerR, endDeg);
  const p4 = polarPoint(cx, cy, innerR, startDeg);
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR.toFixed(2)} ${outerR.toFixed(2)} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR.toFixed(2)} ${innerR.toFixed(2)} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function buildPianoKeys(
  startMidi = 60,
  octaves = 2,
  whiteWidth = 34,
  whiteHeight = 132,
): { keys: PianoKeyGeometry[]; totalWidth: number; totalHeight: number } {
  const totalSemitones = octaves * 12;
  const blackWidth = whiteWidth * 0.62;
  const blackHeight = whiteHeight * 0.62;
  const whites: PianoKeyGeometry[] = [];
  const blacks: PianoKeyGeometry[] = [];

  let whiteIndex = 0;
  for (let i = 0; i < totalSemitones; i++) {
    const midi = startMidi + i;
    const pc = midi % 12;
    const isBlack = BLACK_PCS.has(pc);
    const label = SHARP_NAMES[pc];
    if (!isBlack) {
      whites.push({
        midi,
        pitchClass: pc,
        isBlack: false,
        label,
        x: whiteIndex * whiteWidth,
        y: 0,
        width: whiteWidth,
        height: whiteHeight,
      });
      whiteIndex += 1;
    } else {
      blacks.push({
        midi,
        pitchClass: pc,
        isBlack: true,
        label,
        x: whiteIndex * whiteWidth - blackWidth / 2,
        y: 0,
        width: blackWidth,
        height: blackHeight,
      });
    }
  }

  return {
    keys: [...whites, ...blacks],
    totalWidth: whiteIndex * whiteWidth,
    totalHeight: whiteHeight,
  };
}

export function buildKeySummaryText(
  analysis: KeyAnalysis,
  progressionLabel: string,
  steps: readonly ResolvedProgressionStep[],
  labels: {
    keyPrefix: string;
    scaleLabel: string;
    signatureLabel: string;
    chordsLabel: string;
    progressionLabel: string;
  },
): string {
  const sigText =
    analysis.accidentalsCount === 0
      ? '0'
      : `${analysis.accidentalsBadge} (${analysis.accidentalsList.join(', ')})`;
  const chordsLine = analysis.diatonicChords
    .map((c) => `${c.roman}: ${c.symbol} [${c.seventhSymbol}]`)
    .join(' · ');
  const progLine = steps.map((s) => `${s.roman}(${s.symbol})`).join(' → ');

  return [
    `${labels.keyPrefix}: ${analysis.keyLabel} (${analysis.mode})`,
    `${labels.signatureLabel}: ${sigText}`,
    `${labels.scaleLabel}: ${analysis.scaleNotes.join(' - ')}`,
    `${labels.chordsLabel}: ${chordsLine}`,
    `${labels.progressionLabel} [${progressionLabel}]: ${progLine}`,
  ].join('\n');
}
