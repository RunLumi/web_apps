export const MIN_CONCERT_A4 = 415;
export const MAX_CONCERT_A4 = 466;
export const DEFAULT_CONCERT_A4 = 440;
export const QUICK_CONCERT_PITCHES: readonly number[] = [432, 440, 442, 444];

export const DEFAULT_TOLERANCE_CENTS = 5;
export const TOLERANCE_OPTIONS: readonly number[] = [2, 5, 10];

export const MIN_DETECT_HZ = 36;
export const MAX_DETECT_HZ = 1400;
export const MIN_RMS_SIGNAL = 0.008;
export const DEFAULT_YIN_THRESHOLD = 0.12;
export const MAX_YIN_ACCEPT = 0.28;
export const HISTORY_CAPACITY = 72;
export const GAUGE_MAX_CENTS = 50;

export const NOTE_NAMES_SHARP: readonly string[] = [
  'C',
  'C\u266f',
  'D',
  'D\u266f',
  'E',
  'F',
  'F\u266f',
  'G',
  'G\u266f',
  'A',
  'A\u266f',
  'B',
];

export const NOTE_NAMES_FLAT: readonly string[] = [
  'C',
  'D\u266d',
  'D',
  'E\u266d',
  'E',
  'F',
  'G\u266d',
  'G',
  'A\u266d',
  'A',
  'B\u266d',
  'B',
];

export type AccidentalMode = 'sharp' | 'flat';

export type TuningDirection = 'flat' | 'in-tune' | 'sharp';

export type HeadstockLayout = 'chromatic' | '3x3' | '4-inline' | '2x2';

export type TuningPresetId =
  | 'chromatic'
  | 'guitar-standard'
  | 'guitar-drop-d'
  | 'guitar-dadgad'
  | 'guitar-half-down'
  | 'bass-4'
  | 'ukulele-gcea'
  | 'ukulele-baritone'
  | 'violin-gdae'
  | 'viola-cgda'
  | 'cello-cgda'
  | 'mandolin-gdae';

export type TuningStringDef = {
  /** Traditional instrument string number (e.g. 6 = lowest guitar string, 1 = highest). */
  stringNumber: number;
  midi: number;
  side: 'left' | 'right';
  slot: number;
};

export type TuningPreset = {
  id: TuningPresetId;
  layout: HeadstockLayout;
  strings: readonly TuningStringDef[];
};

export const TUNING_PRESETS: readonly TuningPreset[] = [
  {
    id: 'guitar-standard',
    layout: '3x3',
    strings: [
      { stringNumber: 6, midi: 40, side: 'left', slot: 2 },
      { stringNumber: 5, midi: 45, side: 'left', slot: 1 },
      { stringNumber: 4, midi: 50, side: 'left', slot: 0 },
      { stringNumber: 3, midi: 55, side: 'right', slot: 0 },
      { stringNumber: 2, midi: 59, side: 'right', slot: 1 },
      { stringNumber: 1, midi: 64, side: 'right', slot: 2 },
    ],
  },
  {
    id: 'guitar-drop-d',
    layout: '3x3',
    strings: [
      { stringNumber: 6, midi: 38, side: 'left', slot: 2 },
      { stringNumber: 5, midi: 45, side: 'left', slot: 1 },
      { stringNumber: 4, midi: 50, side: 'left', slot: 0 },
      { stringNumber: 3, midi: 55, side: 'right', slot: 0 },
      { stringNumber: 2, midi: 59, side: 'right', slot: 1 },
      { stringNumber: 1, midi: 64, side: 'right', slot: 2 },
    ],
  },
  {
    id: 'guitar-dadgad',
    layout: '3x3',
    strings: [
      { stringNumber: 6, midi: 38, side: 'left', slot: 2 },
      { stringNumber: 5, midi: 45, side: 'left', slot: 1 },
      { stringNumber: 4, midi: 50, side: 'left', slot: 0 },
      { stringNumber: 3, midi: 55, side: 'right', slot: 0 },
      { stringNumber: 2, midi: 57, side: 'right', slot: 1 },
      { stringNumber: 1, midi: 62, side: 'right', slot: 2 },
    ],
  },
  {
    id: 'guitar-half-down',
    layout: '3x3',
    strings: [
      { stringNumber: 6, midi: 39, side: 'left', slot: 2 },
      { stringNumber: 5, midi: 44, side: 'left', slot: 1 },
      { stringNumber: 4, midi: 49, side: 'left', slot: 0 },
      { stringNumber: 3, midi: 54, side: 'right', slot: 0 },
      { stringNumber: 2, midi: 58, side: 'right', slot: 1 },
      { stringNumber: 1, midi: 63, side: 'right', slot: 2 },
    ],
  },
  {
    id: 'bass-4',
    layout: '4-inline',
    strings: [
      { stringNumber: 4, midi: 28, side: 'left', slot: 0 },
      { stringNumber: 3, midi: 33, side: 'left', slot: 1 },
      { stringNumber: 2, midi: 38, side: 'left', slot: 2 },
      { stringNumber: 1, midi: 43, side: 'left', slot: 3 },
    ],
  },
  {
    id: 'ukulele-gcea',
    layout: '2x2',
    strings: [
      { stringNumber: 4, midi: 67, side: 'left', slot: 1 },
      { stringNumber: 3, midi: 60, side: 'left', slot: 0 },
      { stringNumber: 2, midi: 64, side: 'right', slot: 0 },
      { stringNumber: 1, midi: 69, side: 'right', slot: 1 },
    ],
  },
  {
    id: 'ukulele-baritone',
    layout: '2x2',
    strings: [
      { stringNumber: 4, midi: 50, side: 'left', slot: 1 },
      { stringNumber: 3, midi: 55, side: 'left', slot: 0 },
      { stringNumber: 2, midi: 59, side: 'right', slot: 0 },
      { stringNumber: 1, midi: 64, side: 'right', slot: 1 },
    ],
  },
  {
    id: 'violin-gdae',
    layout: '2x2',
    strings: [
      { stringNumber: 4, midi: 55, side: 'left', slot: 1 },
      { stringNumber: 3, midi: 62, side: 'left', slot: 0 },
      { stringNumber: 2, midi: 69, side: 'right', slot: 0 },
      { stringNumber: 1, midi: 76, side: 'right', slot: 1 },
    ],
  },
  {
    id: 'viola-cgda',
    layout: '2x2',
    strings: [
      { stringNumber: 4, midi: 48, side: 'left', slot: 1 },
      { stringNumber: 3, midi: 55, side: 'left', slot: 0 },
      { stringNumber: 2, midi: 62, side: 'right', slot: 0 },
      { stringNumber: 1, midi: 69, side: 'right', slot: 1 },
    ],
  },
  {
    id: 'cello-cgda',
    layout: '2x2',
    strings: [
      { stringNumber: 4, midi: 36, side: 'left', slot: 1 },
      { stringNumber: 3, midi: 43, side: 'left', slot: 0 },
      { stringNumber: 2, midi: 50, side: 'right', slot: 0 },
      { stringNumber: 1, midi: 57, side: 'right', slot: 1 },
    ],
  },
  {
    id: 'mandolin-gdae',
    layout: '2x2',
    strings: [
      { stringNumber: 4, midi: 55, side: 'left', slot: 1 },
      { stringNumber: 3, midi: 62, side: 'left', slot: 0 },
      { stringNumber: 2, midi: 69, side: 'right', slot: 0 },
      { stringNumber: 1, midi: 76, side: 'right', slot: 1 },
    ],
  },
  {
    id: 'chromatic',
    layout: 'chromatic',
    strings: [],
  },
];

export type ConcertPitchValidation =
  | { ok: true; a4Hz: number }
  | { ok: false; reason: 'invalid' | 'range' };

export type NoteLabel = {
  letter: string;
  octave: number;
  full: string;
};

export type PitchEvaluation = {
  detectedHz: number;
  midiFloat: number;
  nearestMidi: number;
  targetMidi: number;
  targetHz: number;
  noteLetter: string;
  noteOctave: number;
  noteFull: string;
  targetLetter: string;
  targetOctave: number;
  targetFull: string;
  cents: number;
  absCents: number;
  clampedCents: number;
  direction: TuningDirection;
  inTune: boolean;
  matchedStringNumber: number | null;
};

export type YinDetectionResult =
  | {
      detected: true;
      frequencyHz: number;
      confidence: number;
      rms: number;
      tauRefined: number;
      reason: 'ok';
    }
  | {
      detected: false;
      frequencyHz: null;
      confidence: 0;
      rms: number;
      tauRefined: null;
      reason: 'invalid' | 'silence' | 'no-pitch';
    };

export type YinOptions = {
  minHz?: number;
  maxHz?: number;
  minRms?: number;
  threshold?: number;
  maxAccept?: number;
};

export type PitchHistoryEntry = {
  index: number;
  cents: number;
  clampedCents: number;
  frequencyHz: number;
  noteFull: string;
  inTune: boolean;
};

export function getTuningPreset(id: TuningPresetId): TuningPreset {
  return TUNING_PRESETS.find((preset) => preset.id === id) ?? TUNING_PRESETS[0];
}

export function validateConcertPitch(value: number): ConcertPitchValidation {
  if (!Number.isFinite(value)) {
    return { ok: false, reason: 'invalid' };
  }
  if (value < MIN_CONCERT_A4 || value > MAX_CONCERT_A4) {
    return { ok: false, reason: 'range' };
  }
  return { ok: true, a4Hz: Math.round(value * 10) / 10 };
}

export function frequencyToMidi(hz: number, a4Hz = DEFAULT_CONCERT_A4): number {
  if (!Number.isFinite(hz) || hz <= 0 || !Number.isFinite(a4Hz) || a4Hz <= 0) {
    return 0;
  }
  return 69 + 12 * Math.log2(hz / a4Hz);
}

export function midiToFrequency(midi: number, a4Hz = DEFAULT_CONCERT_A4): number {
  if (!Number.isFinite(midi) || !Number.isFinite(a4Hz) || a4Hz <= 0) {
    return 0;
  }
  return a4Hz * Math.pow(2, (midi - 69) / 12);
}

export function centsBetween(freqHz: number, targetHz: number): number {
  if (!Number.isFinite(freqHz) || freqHz <= 0 || !Number.isFinite(targetHz) || targetHz <= 0) {
    return 0;
  }
  return 1200 * Math.log2(freqHz / targetHz);
}

export function clampCents(cents: number, limit = GAUGE_MAX_CENTS): number {
  if (!Number.isFinite(cents)) return 0;
  if (cents < -limit) return -limit;
  if (cents > limit) return limit;
  return cents;
}

export function midiToNoteLabel(midiNote: number, accidental: AccidentalMode = 'sharp'): NoteLabel {
  const rounded = Math.round(midiNote);
  const index = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  const table = accidental === 'flat' ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
  const letter = table[index] ?? 'C';
  return {
    letter,
    octave,
    full: `${letter}${octave}`,
  };
}

export function findNearestString(
  freqHz: number,
  preset: TuningPreset,
  a4Hz = DEFAULT_CONCERT_A4,
): TuningStringDef | null {
  if (!Number.isFinite(freqHz) || freqHz <= 0 || preset.strings.length === 0) {
    return null;
  }
  let best: TuningStringDef | null = null;
  let bestAbsCents = Infinity;
  for (const str of preset.strings) {
    const targetHz = midiToFrequency(str.midi, a4Hz);
    const abs = Math.abs(centsBetween(freqHz, targetHz));
    if (abs < bestAbsCents) {
      bestAbsCents = abs;
      best = str;
    }
  }
  return best;
}

export function evaluatePitch(params: {
  freqHz: number;
  a4Hz?: number;
  accidental?: AccidentalMode;
  preset?: TuningPreset;
  lockedStringNumber?: number | null;
  toleranceCents?: number;
}): PitchEvaluation {
  const a4Hz = params.a4Hz ?? DEFAULT_CONCERT_A4;
  const accidental = params.accidental ?? 'sharp';
  const preset = params.preset ?? TUNING_PRESETS[TUNING_PRESETS.length - 1];
  const tolerance = params.toleranceCents ?? DEFAULT_TOLERANCE_CENTS;
  const freqHz = params.freqHz;

  const midiFloat = frequencyToMidi(freqHz, a4Hz);
  const nearestMidi = Math.round(midiFloat);
  const noteLabel = midiToNoteLabel(nearestMidi, accidental);

  let targetMidi = nearestMidi;
  let matchedStringNumber: number | null = null;

  if (preset.strings.length > 0) {
    if (params.lockedStringNumber !== null && params.lockedStringNumber !== undefined) {
      const locked = preset.strings.find((s) => s.stringNumber === params.lockedStringNumber);
      if (locked) {
        targetMidi = locked.midi;
        matchedStringNumber = locked.stringNumber;
      }
    } else {
      const nearest = findNearestString(freqHz, preset, a4Hz);
      if (nearest) {
        targetMidi = nearest.midi;
        matchedStringNumber = nearest.stringNumber;
      }
    }
  }

  const targetHz = midiToFrequency(targetMidi, a4Hz);
  const targetLabel = midiToNoteLabel(targetMidi, accidental);
  const cents = centsBetween(freqHz, targetHz);
  const absCents = Math.abs(cents);
  const direction: TuningDirection =
    absCents <= tolerance ? 'in-tune' : cents < 0 ? 'flat' : 'sharp';

  return {
    detectedHz: freqHz,
    midiFloat,
    nearestMidi,
    targetMidi,
    targetHz,
    noteLetter: noteLabel.letter,
    noteOctave: noteLabel.octave,
    noteFull: noteLabel.full,
    targetLetter: targetLabel.letter,
    targetOctave: targetLabel.octave,
    targetFull: targetLabel.full,
    cents,
    absCents,
    clampedCents: clampCents(cents, GAUGE_MAX_CENTS),
    direction,
    inTune: direction === 'in-tune',
    matchedStringNumber,
  };
}

export function computeRms(buffer: ArrayLike<number>): number {
  const len = buffer.length;
  if (len === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < len; i++) {
    const v = buffer[i];
    if (!Number.isFinite(v)) continue;
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / len);
}

/**
 * YIN fundamental pitch detector (de Cheveigné & Kawahara, 2002) with
 * cumulative mean normalized difference function and parabolic interpolation.
 * Pure TypeScript with zero DOM/WebAudio dependencies.
 */
export function detectPitchYin(
  buffer: ArrayLike<number>,
  sampleRate: number,
  options: YinOptions = {},
): YinDetectionResult {
  const n = buffer.length;
  if (!Number.isFinite(sampleRate) || sampleRate < 4000 || n < 64) {
    return {
      detected: false,
      frequencyHz: null,
      confidence: 0,
      rms: 0,
      tauRefined: null,
      reason: 'invalid',
    };
  }

  const minHz = options.minHz ?? MIN_DETECT_HZ;
  const maxHz = options.maxHz ?? MAX_DETECT_HZ;
  const minRms = options.minRms ?? MIN_RMS_SIGNAL;
  const threshold = options.threshold ?? DEFAULT_YIN_THRESHOLD;
  const maxAccept = options.maxAccept ?? MAX_YIN_ACCEPT;

  const rms = computeRms(buffer);
  if (rms < minRms) {
    return {
      detected: false,
      frequencyHz: null,
      confidence: 0,
      rms,
      tauRefined: null,
      reason: 'silence',
    };
  }

  const halfLen = Math.floor(n / 2);
  const tauMin = Math.max(2, Math.floor(sampleRate / maxHz));
  const tauMax = Math.min(halfLen - 1, Math.ceil(sampleRate / minHz));

  if (tauMax <= tauMin + 2) {
    return {
      detected: false,
      frequencyHz: null,
      confidence: 0,
      rms,
      tauRefined: null,
      reason: 'invalid',
    };
  }

  const yin = new Float64Array(tauMax + 2);
  yin[0] = 1;

  let runningSum = 0;
  for (let tau = 1; tau <= tauMax + 1; tau++) {
    let diff = 0;
    const limit = Math.min(halfLen, n - tau);
    for (let j = 0; j < limit; j++) {
      const delta = buffer[j] - buffer[j + tau];
      diff += delta * delta;
    }
    runningSum += diff;
    yin[tau] = runningSum > 0 ? (diff * tau) / runningSum : 1;
  }

  let tauEstimate = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (yin[tau] < threshold) {
      let local = tau;
      while (local + 1 <= tauMax && yin[local + 1] < yin[local]) {
        local++;
      }
      tauEstimate = local;
      break;
    }
  }

  if (tauEstimate === -1) {
    let bestTau = tauMin;
    let bestVal = yin[tauMin];
    for (let tau = tauMin + 1; tau <= tauMax; tau++) {
      if (yin[tau] < bestVal) {
        bestVal = yin[tau];
        bestTau = tau;
      }
    }
    if (bestVal > maxAccept) {
      return {
        detected: false,
        frequencyHz: null,
        confidence: 0,
        rms,
        tauRefined: null,
        reason: 'no-pitch',
      };
    }
    tauEstimate = bestTau;
  }

  let tauRefined = tauEstimate;
  if (tauEstimate > 1 && tauEstimate + 1 < yin.length) {
    const y0 = yin[tauEstimate - 1];
    const y1 = yin[tauEstimate];
    const y2 = yin[tauEstimate + 1];
    const denom = 2 * (2 * y1 - y2 - y0);
    if (Math.abs(denom) > 1e-12) {
      const shift = (y2 - y0) / denom;
      if (Number.isFinite(shift)) {
        tauRefined = tauEstimate + Math.max(-1, Math.min(1, shift));
      }
    }
  }

  const frequencyHz = sampleRate / tauRefined;
  if (!Number.isFinite(frequencyHz) || frequencyHz < minHz || frequencyHz > maxHz) {
    return {
      detected: false,
      frequencyHz: null,
      confidence: 0,
      rms,
      tauRefined: null,
      reason: 'no-pitch',
    };
  }

  const confidence = Math.max(0, Math.min(1, 1 - yin[tauEstimate]));
  return {
    detected: true,
    frequencyHz,
    confidence,
    rms,
    tauRefined,
    reason: 'ok',
  };
}

/**
 * Computes a deterministic simulated frequency around targetHz for Demo mode.
 */
export function computeDemoFrequency(
  targetHz: number,
  offsetCents: number,
  phaseSeconds: number,
  animate = false,
): number {
  if (!Number.isFinite(targetHz) || targetHz <= 0) return DEFAULT_CONCERT_A4;
  const wobble = animate
    ? Math.sin(phaseSeconds * 2.1) * 1.6 + Math.sin(phaseSeconds * 0.7) * 0.9
    : 0;
  const totalCents = offsetCents + wobble;
  return targetHz * Math.pow(2, totalCents / 1200);
}

/**
 * Generates a synthetic sine or harmonic waveform buffer for testing YIN detection.
 */
export function generateTestWaveform(
  frequencyHz: number,
  sampleRate: number,
  length: number,
  harmonics: readonly number[] = [1],
  amplitude = 0.5,
): Float32Array {
  const out = new Float32Array(length);
  let norm = 0;
  for (const h of harmonics) norm += Math.abs(h);
  const scale = norm > 0 ? amplitude / norm : 0;

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    let sample = 0;
    for (let k = 0; k < harmonics.length; k++) {
      const weight = harmonics[k];
      if (weight !== 0) {
        sample += weight * Math.sin(2 * Math.PI * frequencyHz * (k + 1) * t);
      }
    }
    out[i] = sample * scale;
  }
  return out;
}

export function appendPitchHistory(
  history: readonly PitchHistoryEntry[],
  entry: PitchHistoryEntry,
  capacity = HISTORY_CAPACITY,
): PitchHistoryEntry[] {
  const next = [...history, entry];
  if (next.length > capacity) {
    return next.slice(next.length - capacity);
  }
  return next;
}

export type TuningSheetLabels = {
  title: string;
  instrument: string;
  instrumentName: string;
  concertPitch: string;
  tolerance: string;
  stringPrefix: string;
  chromaticNote: string;
  lastReading: string;
  hzUnit: string;
};

export function buildTuningSheetSummary(
  labels: TuningSheetLabels,
  params: {
    preset: TuningPreset;
    a4Hz: number;
    accidental: AccidentalMode;
    toleranceCents: number;
    activePitch: PitchEvaluation | null;
  },
): string {
  const lines: string[] = [
    labels.title,
    `${labels.instrument}: ${labels.instrumentName}`,
    `${labels.concertPitch}: A4 = ${params.a4Hz.toFixed(1)} ${labels.hzUnit}`,
    `${labels.tolerance}: \u00b1${params.toleranceCents}\u00a2`,
  ];

  if (params.preset.strings.length > 0) {
    lines.push('');
    for (const str of params.preset.strings) {
      const note = midiToNoteLabel(str.midi, params.accidental);
      const hz = midiToFrequency(str.midi, params.a4Hz);
      lines.push(`${labels.stringPrefix} ${str.stringNumber}: ${note.full} — ${hz.toFixed(2)} ${labels.hzUnit}`);
    }
  } else {
    lines.push('', labels.chromaticNote);
  }

  if (params.activePitch) {
    const sign = params.activePitch.cents >= 0 ? '+' : '\u2212';
    lines.push(
      '',
      `${labels.lastReading}: ${params.activePitch.noteFull} (${params.activePitch.detectedHz.toFixed(2)} ${labels.hzUnit}, ${sign}${Math.abs(params.activePitch.cents).toFixed(1)}\u00a2)`,
    );
  }

  return lines.join('\n');
}
