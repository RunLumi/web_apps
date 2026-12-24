export const MAX_TEXT_LENGTH = 50_000;

export type TranslationMode = 'text-to-braille' | 'braille-to-text';

export type BrailleCell = {
  char: string;
  braille: string;
  dots: number[];
  label: string;
  /** True when the character has no braille cell; it is copied unchanged. */
  unmapped?: boolean;
};

export type BrailleAlphabetEntry = {
  letter: string;
  braille: string;
  dots: number[];
};

export type TextToBrailleOptions = {
  markCapitals?: boolean;
};

export type TextToBrailleResult = {
  braille: string;
  cells: BrailleCell[];
  cellCount: number;
};

const CAPITAL_DOTS = [6];
const NUMBER_DOTS = [3, 4, 5, 6];
const LETTER_DOTS_INDICATOR = [5, 6];

export function dotsToUnicode(dots: number[]): string {
  let mask = 0;
  for (const d of dots) {
    if (!Number.isInteger(d) || d < 1 || d > 8) {
      throw new Error('dot');
    }
    mask |= 1 << (d - 1);
  }
  return String.fromCodePoint(0x2800 + mask);
}

const CAPITAL_CELL = dotsToUnicode(CAPITAL_DOTS);
const NUMBER_CELL = dotsToUnicode(NUMBER_DOTS);
const LETTER_INDICATOR_CELL = dotsToUnicode(LETTER_DOTS_INDICATOR);

const LETTER_DOTS: Readonly<Record<string, readonly number[]>> = {
  a: [1],
  b: [1, 2],
  c: [1, 4],
  d: [1, 4, 5],
  e: [1, 5],
  f: [1, 2, 4],
  g: [1, 2, 4, 5],
  h: [1, 2, 5],
  i: [2, 4],
  j: [2, 4, 5],
  k: [1, 3],
  l: [1, 2, 3],
  m: [1, 3, 4],
  n: [1, 3, 4, 5],
  o: [1, 3, 5],
  p: [1, 2, 3, 4],
  q: [1, 2, 3, 4, 5],
  r: [1, 2, 3, 5],
  s: [2, 3, 4],
  t: [2, 3, 4, 5],
  u: [1, 3, 6],
  v: [1, 2, 3, 6],
  w: [2, 4, 5, 6],
  x: [1, 3, 4, 6],
  y: [1, 3, 4, 5, 6],
  z: [1, 3, 5, 6],
};

export const BRAILLE_ALPHABET: BrailleAlphabetEntry[] = Object.entries(LETTER_DOTS).map(
  ([letter, dots]) => ({
    letter,
    braille: dotsToUnicode([...dots]),
    dots: [...dots],
  }),
);

const DIGIT_DOTS: Readonly<Record<string, readonly number[]>> = {
  '1': LETTER_DOTS.a,
  '2': LETTER_DOTS.b,
  '3': LETTER_DOTS.c,
  '4': LETTER_DOTS.d,
  '5': LETTER_DOTS.e,
  '6': LETTER_DOTS.f,
  '7': LETTER_DOTS.g,
  '8': LETTER_DOTS.h,
  '9': LETTER_DOTS.i,
  '0': LETTER_DOTS.j,
};

// Unified English Braille (UEB) Grade 1 punctuation
const PUNCT_DOTS: Readonly<Record<string, readonly (readonly number[])[]>> = {
  '.': [[2, 5, 6]],
  ',': [[2]],
  ';': [[2, 3]],
  ':': [[2, 5]],
  '?': [[2, 3, 6]],
  '!': [[2, 3, 5]],
  '-': [[3, 6]],
  "'": [[3]],
  '(': [[5], [1, 2, 6]],
  ')': [[5], [3, 4, 5]],
};

const GLYPH_TO_LETTER = new Map<string, string>(
  BRAILLE_ALPHABET.map((entry) => [entry.braille, entry.letter]),
);

const GLYPH_TO_DIGIT = new Map<string, string>(
  Object.entries(DIGIT_DOTS).map(([digit, dots]) => [dotsToUnicode([...dots]), digit]),
);

const GLYPH_TO_PUNCT = new Map<string, string>();
const MULTI_GLYPH_TO_PUNCT = new Map<string, string>();

for (const [punct, seq] of Object.entries(PUNCT_DOTS)) {
  const glyphs = seq.map((dots) => dotsToUnicode([...dots])).join('');
  if (seq.length === 1) {
    GLYPH_TO_PUNCT.set(glyphs, punct);
  } else {
    MULTI_GLYPH_TO_PUNCT.set(glyphs, punct);
  }
}

export function unicodeToDots(glyph: string): number[] {
  const cp = glyph.codePointAt(0);
  if (cp === undefined || cp < 0x2800 || cp > 0x28ff) return [];
  const mask = cp - 0x2800;
  const dots: number[] = [];
  for (let d = 1; d <= 8; d++) {
    if (mask & (1 << (d - 1))) dots.push(d);
  }
  return dots;
}

export function textToBraille(
  input: string,
  opts: TextToBrailleOptions = {},
): TextToBrailleResult {
  if (input.length > MAX_TEXT_LENGTH) {
    throw new Error('limit');
  }

  const markCapitals = opts.markCapitals ?? true;
  const cells: BrailleCell[] = [];
  const out: string[] = [];
  let inNumber = false;
  let cellCount = 0;

  // A typographic apostrophe between letters (it’s) is the same UEB apostrophe as '.
  for (const ch of input.replace(/(?<=[A-Za-z])’(?=[A-Za-z])/g, "'")) {
    if (ch >= '0' && ch <= '9') {
      if (!inNumber) {
        out.push(NUMBER_CELL);
        cells.push({
          char: '',
          braille: NUMBER_CELL,
          dots: [...NUMBER_DOTS],
          label: 'number',
        });
        cellCount++;
        inNumber = true;
      }
      const dots = [...DIGIT_DOTS[ch]];
      const glyph = dotsToUnicode(dots);
      out.push(glyph);
      cells.push({ char: ch, braille: glyph, dots, label: ch });
      cellCount++;
      continue;
    }

    const wasInNumber = inNumber;
    // UEB: a full stop or comma does not end numeric mode (3.5, 1,000).
    inNumber = inNumber && (ch === '.' || ch === ',');

    const lower = ch.toLowerCase();
    const isAsciiUpper = ch >= 'A' && ch <= 'Z';
    const isAsciiLower = ch >= 'a' && ch <= 'z';

    if (isAsciiUpper || isAsciiLower) {
      if (isAsciiUpper && markCapitals) {
        out.push(CAPITAL_CELL);
        cells.push({
          char: '',
          braille: CAPITAL_CELL,
          dots: [...CAPITAL_DOTS],
          label: 'capital',
        });
        cellCount++;
      } else if (wasInNumber && lower >= 'a' && lower <= 'j') {
        // UEB grade-1 letter indicator cancels numeric mode before letters a–j
        out.push(LETTER_INDICATOR_CELL);
        cells.push({
          char: '',
          braille: LETTER_INDICATOR_CELL,
          dots: [...LETTER_DOTS_INDICATOR],
          label: 'letter',
        });
        cellCount++;
      }
      const dots = [...LETTER_DOTS[lower]];
      const glyph = dotsToUnicode(dots);
      out.push(glyph);
      cells.push({ char: ch, braille: glyph, dots, label: ch });
      cellCount++;
      continue;
    }

    const punctSeq = PUNCT_DOTS[ch];
    if (punctSeq) {
      for (const dotGroup of punctSeq) {
        const dots = [...dotGroup];
        const glyph = dotsToUnicode(dots);
        out.push(glyph);
        cells.push({ char: ch, braille: glyph, dots, label: ch });
        cellCount++;
      }
      continue;
    }

    if (ch === ' ') {
      out.push(' ');
      cells.push({ char: ' ', braille: ' ', dots: [], label: 'space' });
      continue;
    }

    if (ch === '\n' || ch === '\r' || ch === '\t') {
      out.push(ch);
      cells.push({ char: ch, braille: ch, dots: [], label: 'newline' });
      continue;
    }

    out.push(ch);
    cells.push({ char: ch, braille: ch, dots: [], label: ch, unmapped: true });
  }

  return {
    braille: out.join(''),
    cells,
    cellCount,
  };
}

export function brailleToText(input: string): string {
  if (input.length > MAX_TEXT_LENGTH) {
    throw new Error('limit');
  }

  const chars = Array.from(input);
  const out: string[] = [];
  let capitalNext = false;
  let numberMode = false;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];

    if (ch === CAPITAL_CELL) {
      capitalNext = true;
      numberMode = false;
      continue;
    }

    if (ch === NUMBER_CELL) {
      numberMode = true;
      capitalNext = false;
      continue;
    }

    if (ch === LETTER_INDICATOR_CELL) {
      numberMode = false;
      capitalNext = false;
      continue;
    }

    if (i + 1 < chars.length) {
      const pair = ch + chars[i + 1];
      const multiPunct = MULTI_GLYPH_TO_PUNCT.get(pair);
      if (multiPunct) {
        out.push(multiPunct);
        numberMode = false;
        capitalNext = false;
        i++;
        continue;
      }
    }

    if (numberMode) {
      const digit = GLYPH_TO_DIGIT.get(ch);
      if (digit) {
        out.push(digit);
        capitalNext = false;
        continue;
      }
    }

    const letter = GLYPH_TO_LETTER.get(ch);
    if (letter) {
      out.push(capitalNext ? letter.toUpperCase() : letter);
      numberMode = false;
      capitalNext = false;
      continue;
    }

    const punct = GLYPH_TO_PUNCT.get(ch);
    if (punct) {
      out.push(punct);
      numberMode = numberMode && (punct === '.' || punct === ',');
      capitalNext = false;
      continue;
    }

    if (ch === ' ' || ch === '\u2800') {
      out.push(' ');
      numberMode = false;
      capitalNext = false;
      continue;
    }

    out.push(ch);
    numberMode = false;
    capitalNext = false;
  }

  return out.join('');
}

/** Legend cells for Braille input: patterns, spaces, line breaks and unmapped characters. */
export function brailleInputCells(input: string): BrailleCell[] {
  return Array.from(input, (ch): BrailleCell => {
    if (ch === ' ' || ch === '\u2800') return { char: ' ', braille: ch, dots: [], label: 'space' };
    if (ch === '\n' || ch === '\r' || ch === '\t') {
      return { char: ch, braille: ch, dots: [], label: 'newline' };
    }
    const dots = unicodeToDots(ch);
    if (dots.length === 0) return { char: ch, braille: ch, dots, label: ch, unmapped: true };
    const label = ch === '⠠' ? 'capital' : ch === '⠼' ? 'number' : ch === '⠰' ? 'letter' : ch;
    return { char: ch, braille: ch, dots, label };
  });
}

/**
 * Counts characters that were copied to the output unconverted: input without braille dots and,
 * when decoding, braille patterns this tool has no mapping for.
 */
export function unsupportedCount(
  mode: TranslationMode,
  cells: readonly BrailleCell[],
  output: string,
): number {
  const unmapped = cells.filter((cell) => cell.unmapped).length;
  if (mode === 'text-to-braille') return unmapped;
  return unmapped + (output.match(/[\u2801-\u28ff]/g)?.length ?? 0);
}

/**
 * Re-expresses the input when the user switches mode: text becomes Braille for braille-to-text mode
 * and Braille becomes text otherwise. Input over the limit cannot be converted, so it is returned
 * unchanged instead of being replaced.
 */
export function inputForMode(input: string, mode: TranslationMode, markCapitals: boolean): string {
  if (input.length > MAX_TEXT_LENGTH) return input;
  return mode === 'braille-to-text'
    ? textToBraille(input, { markCapitals }).braille
    : brailleToText(input);
}

/** Download name for an output: Braille output is braille.txt, decoded text is text.txt. */
export function outputFileName(mode: TranslationMode): string {
  return mode === 'text-to-braille' ? 'braille.txt' : 'text.txt';
}
