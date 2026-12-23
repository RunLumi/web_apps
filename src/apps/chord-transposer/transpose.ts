export const MAX_CHORD_TEXT = 200_000;

export type AccidentalPreference = 'auto' | 'sharps' | 'flats';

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

const NOTE_TO_INDEX: Record<string, number> = {
  C: 0,
  'B#': 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  'E#': 5,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  Cb: 11,
};

const INTERVAL_NUM = '(?:13|11|9|7|6|5|4|3|2)';
const ALTERATION_ATOM = `(?:(?:maj|min|m|add|sus|no|omit|[#b+-])?${INTERVAL_NUM}|alt)`;
const PAREN_GROUP = `\\(${ALTERATION_ATOM}(?:,${ALTERATION_ATOM})*\\)`;
const SUFFIX_PATTERN =
  `(?:maj|min|m|M|dim|aug|sus(?:2|4)?|add(?:13|11|9|6|4|2)|[°ø+])?` +
  `(?:6\\/9|${INTERVAL_NUM})?` +
  `(?:(?:maj|min|sus)(?:13|11|9|7|6|4|2)?|add(?:13|11|9|6|4|2)|alt|[#b+-](?:13|11|9|5)|${PAREN_GROUP}|${ALTERATION_ATOM})*`;

const CHORD_REGEX = new RegExp(
  `^([A-G](?:#|b)?)(${SUFFIX_PATTERN})(?:\\/([A-G](?:#|b)?))?$`,
);

const BARLINE_REGEX = /^(?:\|+|[/-])$/;
// "N.C." (no chord), repeat counts such as "x2" or "×4", and the "%" repeat sign belong on a
// chord line without being chords, so they pass through untouched.
const NO_CHORD_MARKER_REGEX = /^(?:N\.C\.?|[x×]\d{1,2}|%)$/i;
// Real chord symbols are far shorter. The cap stops the nested optional groups in SUFFIX_PATTERN
// from backtracking exponentially on pasted junk such as "Cb9b9b9...!".
const MAX_CHORD_TOKEN_LENGTH = 32;
const CHORDPRO_REGEX = /\[([^\[\]\s]+)\]/g;

function normalizeSemitones(semitones: number): number {
  if (!Number.isFinite(semitones)) {
    throw new Error('semitones');
  }
  const rounded = Math.trunc(semitones);
  return ((rounded % 12) + 12) % 12;
}

function shiftNote(
  note: string,
  shift: number,
  signedSemitones: number,
  pref: AccidentalPreference,
): string {
  const index = NOTE_TO_INDEX[note];
  if (index === undefined) return note;

  if (shift === 0 && pref === 'auto') {
    return note;
  }

  const targetIndex = (index + shift) % 12;
  let useFlats: boolean;
  if (pref === 'flats') {
    useFlats = true;
  } else if (pref === 'sharps') {
    useFlats = false;
  } else if (note.includes('b')) {
    useFlats = true;
  } else if (note.includes('#')) {
    useFlats = false;
  } else {
    useFlats = signedSemitones < 0;
  }

  return useFlats ? FLAT_NOTES[targetIndex] : SHARP_NOTES[targetIndex];
}

/**
 * Transposes a single chord token (e.g. `D/F#`, `Em7`, `Cadd9`) by `semitones`.
 * Returns `null` if the input is not a recognized chord symbol.
 */
export function transposeChord(
  chord: string,
  semitones: number,
  pref: AccidentalPreference = 'auto',
): string | null {
  if (!chord || chord.length > MAX_CHORD_TOKEN_LENGTH) return null;
  const match = CHORD_REGEX.exec(chord);
  if (!match) return null;

  const shift = normalizeSemitones(semitones);
  const signedSemitones = Math.trunc(semitones);
  const [, root, suffix = '', bass] = match;

  const nextRoot = shiftNote(root, shift, signedSemitones, pref);
  const nextBass = bass ? `/${shiftNote(bass, shift, signedSemitones, pref)}` : '';

  return `${nextRoot}${suffix}${nextBass}`;
}

export interface TransposeSheetResult {
  output: string;
  chordsChanged: number;
  uniqueChords: string[];
  capoFret: number;
}

interface LineToken {
  text: string;
  start: number;
  end: number;
}

function tokenizeWithOffsets(line: string): LineToken[] {
  const tokens: LineToken[] = [];
  // Pipes are tokens of their own, so "|G" and "C|D" split into barlines and chords.
  const regex = /\|+|[^\s|]+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    tokens.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

function recordChord(
  original: string,
  transposed: string,
  uniqueSet: Set<string>,
  uniqueChords: string[],
  counters: { changed: number },
): void {
  if (transposed !== original) {
    counters.changed += 1;
  }
  if (!uniqueSet.has(transposed)) {
    uniqueSet.add(transposed);
    uniqueChords.push(transposed);
  }
}

function transposeChordProLine(
  line: string,
  semitones: number,
  pref: AccidentalPreference,
  uniqueSet: Set<string>,
  uniqueChords: string[],
  counters: { changed: number },
): { text: string; hadChord: boolean } {
  let hadChord = false;
  const text = line.replace(CHORDPRO_REGEX, (full, inner: string) => {
    const next = transposeChord(inner, semitones, pref);
    if (!next) return full;
    hadChord = true;
    recordChord(inner, next, uniqueSet, uniqueChords, counters);
    return `[${next}]`;
  });
  return { text, hadChord };
}

interface LinePiece {
  text: string;
  from: string | null;
  to: string | null;
}

// Classifies one token of a standalone chord line. Barlines and no-chord markers pass through; a
// chord, bare or in parentheses, is transposed. Anything else returns null, which marks the line
// as lyrics.
function transposeLineToken(
  text: string,
  semitones: number,
  pref: AccidentalPreference,
): LinePiece | null {
  if (BARLINE_REGEX.test(text) || NO_CHORD_MARKER_REGEX.test(text)) {
    return { text, from: null, to: null };
  }
  const wrapped = /^\((.+)\)$/.exec(text);
  const inner = wrapped?.[1];
  const chord = inner ?? text;
  const next = transposeChord(chord, semitones, pref);
  if (!next) return null;
  return { text: inner === undefined ? next : `(${next})`, from: chord, to: next };
}

function transposeChordOnlyLine(
  line: string,
  semitones: number,
  pref: AccidentalPreference,
  uniqueSet: Set<string>,
  uniqueChords: string[],
  counters: { changed: number },
): string {
  const tokens = tokenizeWithOffsets(line);
  if (tokens.length === 0) return line;

  const transposedTokens: LinePiece[] = [];
  let chordCount = 0;

  for (const token of tokens) {
    const piece = transposeLineToken(token.text, semitones, pref);
    if (!piece) {
      // Not a standalone chord line — preserve lyrics untouched.
      return line;
    }
    if (piece.to !== null) chordCount += 1;
    transposedTokens.push(piece);
  }

  if (chordCount === 0) return line;

  let out = line.slice(0, tokens[0].start);
  let curCol = tokens[0].start;

  for (let i = 0; i < tokens.length; i += 1) {
    const orig = tokens[i];
    const piece = transposedTokens[i]!;
    if (piece.from !== null && piece.to !== null) {
      recordChord(piece.from, piece.to, uniqueSet, uniqueChords, counters);
    }

    out += piece.text;
    curCol += piece.text.length;

    if (i < tokens.length - 1) {
      const nextOrig = tokens[i + 1];
      const origGap = line.slice(orig.end, nextOrig.start);
      const targetSpaces = nextOrig.start - curCol;
      // Attached pieces such as "|G" keep touching, so no space is invented between them.
      if (origGap.length > 0 && targetSpaces === origGap.length) {
        out += origGap;
        curCol += origGap.length;
      } else if (origGap.length > 0) {
        const count = Math.max(1, targetSpaces);
        out += ' '.repeat(count);
        curCol += count;
      }
    }
  }

  out += line.slice(tokens[tokens.length - 1].end);
  return out;
}

/**
 * Transposes both inline ChordPro brackets (`[G]`) and standalone chord-over-lyrics
 * lines in a chord sheet while leaving lyric lines intact and preserving column spacing.
 */
export function transposeSheet(
  text: string,
  semitones: number,
  pref: AccidentalPreference = 'auto',
): TransposeSheetResult {
  if (text.length > MAX_CHORD_TEXT) {
    throw new Error('limit');
  }
  const shift = normalizeSemitones(semitones);
  const capoFret = (12 - shift) % 12;

  if (!text) {
    return {
      output: '',
      chordsChanged: 0,
      uniqueChords: [],
      capoFret,
    };
  }

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const uniqueSet = new Set<string>();
  const uniqueChords: string[] = [];
  const counters = { changed: 0 };

  const outLines = lines.map((line) => {
    if (!line.trim()) return line;

    if (line.includes('[')) {
      const chordPro = transposeChordProLine(
        line,
        semitones,
        pref,
        uniqueSet,
        uniqueChords,
        counters,
      );
      if (chordPro.hadChord) {
        return chordPro.text;
      }
    }

    return transposeChordOnlyLine(
      line,
      semitones,
      pref,
      uniqueSet,
      uniqueChords,
      counters,
    );
  });

  return {
    output: outLines.join('\n'),
    chordsChanged: counters.changed,
    uniqueChords,
    capoFret,
  };
}
