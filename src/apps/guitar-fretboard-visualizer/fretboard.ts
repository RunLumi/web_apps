export const SHARP_NOTES = [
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
] as const;

export const FLAT_NOTES = [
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
] as const;

export type AccidentalMode = 'sharp' | 'flat';
export type PatternCategory = 'scale' | 'chord';
export type LabelMode = 'note' | 'interval' | 'degree';
export type FretRangeMax = 12 | 15 | 22;

export const FRET_RANGE_OPTIONS: readonly FretRangeMax[] = [12, 15, 22];
export const MIN_FRET = 0;
export const MAX_FRET = 22;
export const INLAY_SINGLE_FRETS: readonly number[] = [3, 5, 7, 9, 15, 17, 19, 21];
export const INLAY_DOUBLE_FRETS: readonly number[] = [12];

export type IntervalStep = {
  semitones: number;
  interval: string;
  degree: string;
};

export const SCALE_IDS = [
  'major',
  'natural-minor',
  'harmonic-minor',
  'melodic-minor',
  'major-pentatonic',
  'minor-pentatonic',
  'blues',
  'dorian',
  'phrygian',
  'lydian',
  'mixolydian',
  'locrian',
] as const;

export type ScaleId = (typeof SCALE_IDS)[number];

export const CHORD_IDS = [
  'major',
  'minor',
  'diminished',
  'augmented',
  'dom7',
  'maj7',
  'min7',
  'sus2',
  'sus4',
  'add9',
  'power5',
] as const;

export type ChordId = (typeof CHORD_IDS)[number];
export type PatternId = ScaleId | ChordId;

export type PatternDef = {
  id: PatternId;
  category: PatternCategory;
  steps: readonly IntervalStep[];
};

const step = (semitones: number, interval: string, degree: string): IntervalStep => ({
  semitones,
  interval,
  degree,
});

export const SCALE_DEFS: Record<ScaleId, PatternDef> = {
  major: {
    id: 'major',
    category: 'scale',
    steps: [
      step(0, 'R', '1'),
      step(2, '2', '2'),
      step(4, '3', '3'),
      step(5, '4', '4'),
      step(7, '5', '5'),
      step(9, '6', '6'),
      step(11, '7', '7'),
    ],
  },
  'natural-minor': {
    id: 'natural-minor',
    category: 'scale',
    steps: [
      step(0, 'R', '1'),
      step(2, '2', '2'),
      step(3, 'b3', 'b3'),
      step(5, '4', '4'),
      step(7, '5', '5'),
      step(8, 'b6', 'b6'),
      step(10, 'b7', 'b7'),
    ],
  },
  'harmonic-minor': {
    id: 'harmonic-minor',
    category: 'scale',
    steps: [
      step(0, 'R', '1'),
      step(2, '2', '2'),
      step(3, 'b3', 'b3'),
      step(5, '4', '4'),
      step(7, '5', '5'),
      step(8, 'b6', 'b6'),
      step(11, '7', '7'),
    ],
  },
  'melodic-minor': {
    id: 'melodic-minor',
    category: 'scale',
    steps: [
      step(0, 'R', '1'),
      step(2, '2', '2'),
      step(3, 'b3', 'b3'),
      step(5, '4', '4'),
      step(7, '5', '5'),
      step(9, '6', '6'),
      step(11, '7', '7'),
    ],
  },
  'major-pentatonic': {
    id: 'major-pentatonic',
    category: 'scale',
    steps: [
      step(0, 'R', '1'),
      step(2, '2', '2'),
      step(4, '3', '3'),
      step(7, '5', '5'),
      step(9, '6', '6'),
    ],
  },
  'minor-pentatonic': {
    id: 'minor-pentatonic',
    category: 'scale',
    steps: [
      step(0, 'R', '1'),
      step(3, 'b3', 'b3'),
      step(5, '4', '4'),
      step(7, '5', '5'),
      step(10, 'b7', 'b7'),
    ],
  },
  blues: {
    id: 'blues',
    category: 'scale',
    steps: [
      step(0, 'R', '1'),
      step(3, 'b3', 'b3'),
      step(5, '4', '4'),
      step(6, 'b5', 'b5'),
      step(7, '5', '5'),
      step(10, 'b7', 'b7'),
    ],
  },
  dorian: {
    id: 'dorian',
    category: 'scale',
    steps: [
      step(0, 'R', '1'),
      step(2, '2', '2'),
      step(3, 'b3', 'b3'),
      step(5, '4', '4'),
      step(7, '5', '5'),
      step(9, '6', '6'),
      step(10, 'b7', 'b7'),
    ],
  },
  phrygian: {
    id: 'phrygian',
    category: 'scale',
    steps: [
      step(0, 'R', '1'),
      step(1, 'b2', 'b2'),
      step(3, 'b3', 'b3'),
      step(5, '4', '4'),
      step(7, '5', '5'),
      step(8, 'b6', 'b6'),
      step(10, 'b7', 'b7'),
    ],
  },
  lydian: {
    id: 'lydian',
    category: 'scale',
    steps: [
      step(0, 'R', '1'),
      step(2, '2', '2'),
      step(4, '3', '3'),
      step(6, '#4', '#4'),
      step(7, '5', '5'),
      step(9, '6', '6'),
      step(11, '7', '7'),
    ],
  },
  mixolydian: {
    id: 'mixolydian',
    category: 'scale',
    steps: [
      step(0, 'R', '1'),
      step(2, '2', '2'),
      step(4, '3', '3'),
      step(5, '4', '4'),
      step(7, '5', '5'),
      step(9, '6', '6'),
      step(10, 'b7', 'b7'),
    ],
  },
  locrian: {
    id: 'locrian',
    category: 'scale',
    steps: [
      step(0, 'R', '1'),
      step(1, 'b2', 'b2'),
      step(3, 'b3', 'b3'),
      step(5, '4', '4'),
      step(6, 'b5', 'b5'),
      step(8, 'b6', 'b6'),
      step(10, 'b7', 'b7'),
    ],
  },
};

export const CHORD_DEFS: Record<ChordId, PatternDef> = {
  major: {
    id: 'major',
    category: 'chord',
    steps: [step(0, 'R', '1'), step(4, '3', '3'), step(7, '5', '5')],
  },
  minor: {
    id: 'minor',
    category: 'chord',
    steps: [step(0, 'R', '1'), step(3, 'b3', 'b3'), step(7, '5', '5')],
  },
  diminished: {
    id: 'diminished',
    category: 'chord',
    steps: [step(0, 'R', '1'), step(3, 'b3', 'b3'), step(6, 'b5', 'b5')],
  },
  augmented: {
    id: 'augmented',
    category: 'chord',
    steps: [step(0, 'R', '1'), step(4, '3', '3'), step(8, '#5', '#5')],
  },
  dom7: {
    id: 'dom7',
    category: 'chord',
    steps: [
      step(0, 'R', '1'),
      step(4, '3', '3'),
      step(7, '5', '5'),
      step(10, 'b7', 'b7'),
    ],
  },
  maj7: {
    id: 'maj7',
    category: 'chord',
    steps: [
      step(0, 'R', '1'),
      step(4, '3', '3'),
      step(7, '5', '5'),
      step(11, '7', '7'),
    ],
  },
  min7: {
    id: 'min7',
    category: 'chord',
    steps: [
      step(0, 'R', '1'),
      step(3, 'b3', 'b3'),
      step(7, '5', '5'),
      step(10, 'b7', 'b7'),
    ],
  },
  sus2: {
    id: 'sus2',
    category: 'chord',
    steps: [step(0, 'R', '1'), step(2, '2', '2'), step(7, '5', '5')],
  },
  sus4: {
    id: 'sus4',
    category: 'chord',
    steps: [step(0, 'R', '1'), step(5, '4', '4'), step(7, '5', '5')],
  },
  add9: {
    id: 'add9',
    category: 'chord',
    steps: [
      step(0, 'R', '1'),
      step(4, '3', '3'),
      step(7, '5', '5'),
      step(14, '9', '9'),
    ],
  },
  power5: {
    id: 'power5',
    category: 'chord',
    steps: [step(0, 'R', '1'), step(7, '5', '5')],
  },
};

export const TUNING_IDS = [
  'standard',
  'drop-d',
  'dadgad',
  'open-g',
  'open-d',
  'eb-standard',
  'bass-standard',
] as const;

export type TuningId = (typeof TUNING_IDS)[number];

export type TuningDef = {
  id: TuningId;
  /** Open MIDI notes ordered lowest-pitched string to highest-pitched string. */
  openMidis: readonly number[];
  /** Number of lowest strings that are wound. */
  woundCount: number;
  /** Whether this tuning is for a bass instrument (thicker gauges, lower octave). */
  isBass: boolean;
  /** Default accidental convention for displaying the tuning summary string. */
  defaultAccidental: AccidentalMode;
  /** Canonical tuning label (low to high). */
  notesLabel: string;
};

export const TUNING_DEFS: Record<TuningId, TuningDef> = {
  standard: {
    id: 'standard',
    openMidis: [40, 45, 50, 55, 59, 64],
    woundCount: 3,
    isBass: false,
    defaultAccidental: 'sharp',
    notesLabel: 'E-A-D-G-B-E',
  },
  'drop-d': {
    id: 'drop-d',
    openMidis: [38, 45, 50, 55, 59, 64],
    woundCount: 3,
    isBass: false,
    defaultAccidental: 'sharp',
    notesLabel: 'D-A-D-G-B-E',
  },
  dadgad: {
    id: 'dadgad',
    openMidis: [38, 45, 50, 55, 57, 62],
    woundCount: 3,
    isBass: false,
    defaultAccidental: 'sharp',
    notesLabel: 'D-A-D-G-A-D',
  },
  'open-g': {
    id: 'open-g',
    openMidis: [38, 43, 50, 55, 59, 62],
    woundCount: 3,
    isBass: false,
    defaultAccidental: 'sharp',
    notesLabel: 'D-G-D-G-B-D',
  },
  'open-d': {
    id: 'open-d',
    openMidis: [38, 45, 50, 54, 57, 62],
    woundCount: 3,
    isBass: false,
    defaultAccidental: 'sharp',
    notesLabel: 'D-A-D-F#-A-D',
  },
  'eb-standard': {
    id: 'eb-standard',
    openMidis: [39, 44, 49, 54, 58, 63],
    woundCount: 3,
    isBass: false,
    defaultAccidental: 'flat',
    notesLabel: 'Eb-Ab-Db-Gb-Bb-Eb',
  },
  'bass-standard': {
    id: 'bass-standard',
    openMidis: [28, 33, 38, 43],
    woundCount: 4,
    isBass: true,
    defaultAccidental: 'sharp',
    notesLabel: 'E-A-D-G',
  },
};

export const DEFAULT_ROOT_INDEX = 9; // A
export const DEFAULT_CATEGORY: PatternCategory = 'scale';
export const DEFAULT_SCALE_ID: ScaleId = 'minor-pentatonic';
export const DEFAULT_CHORD_ID: ChordId = 'major';
export const DEFAULT_TUNING_ID: TuningId = 'standard';
export const DEFAULT_FRET_MAX: FretRangeMax = 15;
export const DEFAULT_ACCIDENTAL: AccidentalMode = 'sharp';
export const DEFAULT_LABEL_MODE: LabelMode = 'note';

export type FretboardError =
  | 'invalid_root'
  | 'invalid_pattern'
  | 'invalid_tuning'
  | 'invalid_fret_range'
  | 'invalid_window';

export type Result<T, E> = { ok: true; data: T } | { ok: false; error: E };

export type PatternNoteRow = {
  pitchClass: number;
  noteName: string;
  semitones: number;
  interval: string;
  degree: string;
  isRoot: boolean;
};

export type PatternDetail = {
  id: PatternId;
  category: PatternCategory;
  rootIndex: number;
  rootName: string;
  formula: string;
  notes: PatternNoteRow[];
};

export type FretboardCell = {
  stringIndex: number;
  stringNumber: number;
  fret: number;
  midi: number;
  hz: number;
  pitchClass: number;
  noteName: string;
  fullNoteName: string;
  isActive: boolean;
  isRoot: boolean;
  interval: string | null;
  degree: string | null;
  label: string;
  inWindow: boolean;
};

export type FretboardStringRow = {
  /** 0 = lowest-pitched string in the tuning, N-1 = highest-pitched string. */
  stringIndex: number;
  /** Standard musician string number: 1 = highest-pitched string, N = lowest-pitched string. */
  stringNumber: number;
  openMidi: number;
  openNoteName: string;
  isWound: boolean;
  strokeWidth: number;
  cells: FretboardCell[];
};

export type FretboardOptions = {
  rootIndex: number;
  category: PatternCategory;
  patternId: PatternId;
  tuningId: TuningId;
  fretMax: FretRangeMax;
  accidental: AccidentalMode;
  labelMode: LabelMode;
  windowEnabled?: boolean;
  windowStart?: number;
  windowEnd?: number;
};

export type FretboardSnapshot = {
  rootIndex: number;
  rootName: string;
  tuning: TuningDef;
  tuningLabel: string;
  pattern: PatternDetail;
  fretMax: FretRangeMax;
  accidental: AccidentalMode;
  labelMode: LabelMode;
  windowEnabled: boolean;
  windowStart: number;
  windowEnd: number;
  /** Strings ordered top-to-bottom as viewed on a standard fretboard diagram (highest pitch first). */
  strings: FretboardStringRow[];
  activePositionCount: number;
  windowPositionCount: number;
};

export type PlaybackNote = {
  midi: number;
  hz: number;
  noteName: string;
  fullNoteName: string;
  stringNumber: number;
  fret: number;
  delaySec: number;
  durationSec: number;
};

export function normalizePitchClass(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return ((Math.trunc(value) % 12) + 12) % 12;
}

export function midiToHz(midi: number): number {
  if (!Number.isFinite(midi)) return 440;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function getNoteName(pitchClass: number, accidental: AccidentalMode): string {
  const pc = normalizePitchClass(pitchClass);
  return accidental === 'flat' ? FLAT_NOTES[pc] : SHARP_NOTES[pc];
}

export function getFullNoteName(midi: number, accidental: AccidentalMode): string {
  const safeMidi = Math.trunc(Number.isFinite(midi) ? midi : 60);
  const octave = Math.floor(safeMidi / 12) - 1;
  return `${getNoteName(safeMidi, accidental)}${octave}`;
}

export function getTuningLabel(tuningId: TuningId, accidental: AccidentalMode): string {
  const def = TUNING_DEFS[tuningId];
  if (!def) return TUNING_DEFS.standard.notesLabel;
  if (tuningId === 'eb-standard' && accidental === 'flat') {
    return def.notesLabel;
  }
  return def.openMidis.map((midi) => getNoteName(midi, accidental)).join('-');
}

export function getPatternDef(category: PatternCategory, patternId: string): PatternDef | null {
  if (category === 'scale') {
    return Object.prototype.hasOwnProperty.call(SCALE_DEFS, patternId)
      ? SCALE_DEFS[patternId as ScaleId]
      : null;
  }
  if (category === 'chord') {
    return Object.prototype.hasOwnProperty.call(CHORD_DEFS, patternId)
      ? CHORD_DEFS[patternId as ChordId]
      : null;
  }
  return null;
}

export function getPatternIdsForCategory(category: PatternCategory): readonly PatternId[] {
  return category === 'scale' ? SCALE_IDS : CHORD_IDS;
}

export function computeStringStrokeWidth(openMidi: number, isBass: boolean): number {
  if (isBass) {
    // Bass open E1 (28) -> ~4.4px, G2 (43) -> ~2.6px
    const ratio = Math.max(0, Math.min(1, (43 - openMidi) / 15));
    return Number((2.6 + ratio * 1.8).toFixed(2));
  }
  // Guitar open E2 (40) -> ~3.1px, high E4 (64) -> ~1.1px
  const ratio = Math.max(0, Math.min(1, (64 - openMidi) / 26));
  return Number((1.1 + ratio * 2.1).toFixed(2));
}

export function buildPatternDetail(
  rootIndex: number,
  category: PatternCategory,
  patternId: string,
  accidental: AccidentalMode,
): Result<PatternDetail, FretboardError> {
  if (!Number.isInteger(rootIndex) || rootIndex < 0 || rootIndex > 11) {
    return { ok: false, error: 'invalid_root' };
  }
  const def = getPatternDef(category, patternId);
  if (!def) {
    return { ok: false, error: 'invalid_pattern' };
  }
  const rootName = getNoteName(rootIndex, accidental);
  const notes: PatternNoteRow[] = def.steps.map((s) => {
    const pitchClass = normalizePitchClass(rootIndex + s.semitones);
    return {
      pitchClass,
      noteName: getNoteName(pitchClass, accidental),
      semitones: s.semitones,
      interval: s.interval,
      degree: s.degree,
      isRoot: s.semitones === 0,
    };
  });
  const formula = def.steps.map((s) => s.interval).join(' – ');
  return {
    ok: true,
    data: {
      id: def.id,
      category: def.category,
      rootIndex,
      rootName,
      formula,
      notes,
    },
  };
}

export function validateFretWindow(
  windowStart: number,
  windowEnd: number,
  fretMax: FretRangeMax,
): boolean {
  return (
    Number.isInteger(windowStart) &&
    Number.isInteger(windowEnd) &&
    windowStart >= MIN_FRET &&
    windowEnd <= fretMax &&
    windowStart <= windowEnd
  );
}

export function buildFretboardSnapshot(
  options: FretboardOptions,
): Result<FretboardSnapshot, FretboardError> {
  const patternRes = buildPatternDetail(
    options.rootIndex,
    options.category,
    options.patternId,
    options.accidental,
  );
  if (!patternRes.ok) {
    return patternRes;
  }

  if (!Object.prototype.hasOwnProperty.call(TUNING_DEFS, options.tuningId)) {
    return { ok: false, error: 'invalid_tuning' };
  }
  if (!FRET_RANGE_OPTIONS.includes(options.fretMax)) {
    return { ok: false, error: 'invalid_fret_range' };
  }

  const windowEnabled = Boolean(options.windowEnabled);
  const rawStart = options.windowStart ?? 5;
  const rawEnd = options.windowEnd ?? 9;
  const clampedStart = Math.max(MIN_FRET, Math.min(options.fretMax, rawStart));
  const clampedEnd = Math.max(MIN_FRET, Math.min(options.fretMax, rawEnd));

  if (windowEnabled && !validateFretWindow(rawStart, rawEnd, options.fretMax)) {
    return { ok: false, error: 'invalid_window' };
  }

  const tuning = TUNING_DEFS[options.tuningId];
  const pattern = patternRes.data;
  const pcToNote = new Map<number, PatternNoteRow>();
  for (const row of pattern.notes) {
    if (!pcToNote.has(row.pitchClass)) {
      pcToNote.set(row.pitchClass, row);
    }
  }

  const totalStrings = tuning.openMidis.length;
  const strings: FretboardStringRow[] = [];
  let activePositionCount = 0;
  let windowPositionCount = 0;

  // Order top-to-bottom: highest-pitched string first (string 1), lowest last (string N).
  for (let displayIdx = totalStrings - 1; displayIdx >= 0; displayIdx -= 1) {
    const openMidi = tuning.openMidis[displayIdx];
    const stringNumber = totalStrings - displayIdx;
    const isWound = displayIdx < tuning.woundCount;
    const strokeWidth = computeStringStrokeWidth(openMidi, tuning.isBass);
    const openNoteName = getNoteName(openMidi, options.accidental);

    const cells: FretboardCell[] = [];
    for (let fret = MIN_FRET; fret <= options.fretMax; fret += 1) {
      const midi = openMidi + fret;
      const pitchClass = normalizePitchClass(midi);
      const noteName = getNoteName(pitchClass, options.accidental);
      const fullNoteName = getFullNoteName(midi, options.accidental);
      const match = pcToNote.get(pitchClass) ?? null;
      const isActive = match !== null;
      const isRoot = match ? match.isRoot : false;
      const inWindow = !windowEnabled || (fret >= clampedStart && fret <= clampedEnd);

      let label = noteName;
      if (match) {
        if (options.labelMode === 'interval') {
          label = match.interval;
        } else if (options.labelMode === 'degree') {
          label = match.degree;
        }
      }

      if (isActive) {
        activePositionCount += 1;
        if (inWindow) {
          windowPositionCount += 1;
        }
      }

      cells.push({
        stringIndex: displayIdx,
        stringNumber,
        fret,
        midi,
        hz: midiToHz(midi),
        pitchClass,
        noteName,
        fullNoteName,
        isActive,
        isRoot,
        interval: match ? match.interval : null,
        degree: match ? match.degree : null,
        label,
        inWindow,
      });
    }

    strings.push({
      stringIndex: displayIdx,
      stringNumber,
      openMidi,
      openNoteName,
      isWound,
      strokeWidth,
      cells,
    });
  }

  return {
    ok: true,
    data: {
      rootIndex: options.rootIndex,
      rootName: pattern.rootName,
      tuning,
      tuningLabel: getTuningLabel(options.tuningId, options.accidental),
      pattern,
      fretMax: options.fretMax,
      accidental: options.accidental,
      labelMode: options.labelMode,
      windowEnabled,
      windowStart: windowEnabled ? rawStart : clampedStart,
      windowEnd: windowEnabled ? rawEnd : clampedEnd,
      strings,
      activePositionCount,
      windowPositionCount,
    },
  };
}

/**
 * Generates a realistic playable note sequence for either playing the selected scale
 * ascending through one octave, or strumming a playable chord voicing low-to-high.
 */
export function buildPlaybackNotes(snapshot: FretboardSnapshot): PlaybackNote[] {
  const result: PlaybackNote[] = [];

  if (snapshot.pattern.category === 'scale') {
    const startBase = snapshot.tuning.isBass ? 36 : 48; // C2 for bass, C3 for guitar
    const rootMidi = startBase + normalizePitchClass(snapshot.rootIndex);
    const stepDelay = 0.28;
    const durationSec = 0.48;

    const allSteps: Array<{ semitones: number; midi: number }> = [];
    const def = getPatternDef('scale', snapshot.pattern.id);
    if (def) {
      for (const s of def.steps) {
        allSteps.push({ semitones: s.semitones, midi: rootMidi + s.semitones });
      }
      // Resolve upward to the octave root.
      allSteps.push({ semitones: 12, midi: rootMidi + 12 });
    }

    for (let i = 0; i < allSteps.length; i += 1) {
      const midi = allSteps[i].midi;
      result.push({
        midi,
        hz: midiToHz(midi),
        noteName: getNoteName(midi, snapshot.accidental),
        fullNoteName: getFullNoteName(midi, snapshot.accidental),
        stringNumber: 0,
        fret: 0,
        delaySec: Number((i * stepDelay).toFixed(3)),
        durationSec,
      });
    }
    return result;
  }

  // Chord mode: strum one playable note per string from lowest string to highest string.
  const lowToHigh = [...snapshot.strings].reverse();
  const minFret = snapshot.windowEnabled ? snapshot.windowStart : 0;
  const maxFret = snapshot.windowEnabled ? snapshot.windowEnd : Math.min(5, snapshot.fretMax);
  const strumStep = 0.055;
  const durationSec = 1.6;

  // Prefer starting on a root note on the lowest available string for a grounded voicing.
  let chordStarted = false;
  let strumIndex = 0;
  for (const row of lowToHigh) {
    const candidates = row.cells.filter(
      (c) => c.isActive && c.fret >= minFret && c.fret <= maxFret,
    );
    if (candidates.length === 0) continue;

    let chosen: FretboardCell | null = null;
    if (!chordStarted) {
      chosen = candidates.find((c) => c.isRoot) ?? null;
      if (!chosen) continue;
      chordStarted = true;
    } else {
      chosen = candidates[0];
    }

    result.push({
      midi: chosen.midi,
      hz: chosen.hz,
      noteName: chosen.noteName,
      fullNoteName: chosen.fullNoteName,
      stringNumber: row.stringNumber,
      fret: chosen.fret,
      delaySec: Number((strumIndex * strumStep).toFixed(3)),
      durationSec,
    });
    strumIndex += 1;
  }

  // Fallback: if no root was found inside a narrow window, play root triad stacked from base octave.
  if (result.length === 0) {
    const startBase = snapshot.tuning.isBass ? 36 : 48;
    const rootMidi = startBase + normalizePitchClass(snapshot.rootIndex);
    const def = getPatternDef('chord', snapshot.pattern.id);
    if (def) {
      def.steps.forEach((s, i) => {
        const midi = rootMidi + s.semitones;
        result.push({
          midi,
          hz: midiToHz(midi),
          noteName: getNoteName(midi, snapshot.accidental),
          fullNoteName: getFullNoteName(midi, snapshot.accidental),
          stringNumber: 0,
          fret: 0,
          delaySec: Number((i * strumStep).toFixed(3)),
          durationSec,
        });
      });
    }
  }

  return result;
}
