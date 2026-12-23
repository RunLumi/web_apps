export const MAX_LENGTH = 500_000;

export type StripMode = 'plain' | 'ascii' | 'slug';

export type StripOptions = {
  mode: StripMode;
  expandLigatures: boolean;
  lowercase: boolean;
  collapseSpaces: boolean;
};

export type StripResult = {
  output: string;
  changedChars: number;
  inputLength: number;
  outputLength: number;
};

const BASE_FOLDS: Record<string, string> = {
  đ: 'd',
  Đ: 'D',
  ł: 'l',
  Ł: 'L',
  ø: 'o',
  Ø: 'O',
  ı: 'i',
  İ: 'I',
  ħ: 'h',
  Ħ: 'H',
  ŧ: 't',
  Ŧ: 'T',
};

const LIGATURE_FOLDS: Record<string, string> = {
  // Dutch IJ ligature: NFD does not split it, so it is folded here (U+0133 and U+0132).
  ĳ: 'ij',
  Ĳ: 'IJ',
  ß: 'ss',
  ẞ: 'SS',
  æ: 'ae',
  Æ: 'AE',
  œ: 'oe',
  Œ: 'OE',
  þ: 'th',
  Þ: 'TH',
  ð: 'd',
  Ð: 'D',
};

const CYRILLIC_FOLDS: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  є: 'ye',
  і: 'i',
  ї: 'yi',
  ґ: 'g',
  А: 'A',
  Б: 'B',
  В: 'V',
  Г: 'G',
  Д: 'D',
  Е: 'E',
  Ё: 'Yo',
  Ж: 'Zh',
  З: 'Z',
  И: 'I',
  Й: 'Y',
  К: 'K',
  Л: 'L',
  М: 'M',
  Н: 'N',
  О: 'O',
  П: 'P',
  Р: 'R',
  С: 'S',
  Т: 'T',
  У: 'U',
  Ф: 'F',
  Х: 'Kh',
  Ц: 'Ts',
  Ч: 'Ch',
  Ш: 'Sh',
  Щ: 'Shch',
  Ъ: '',
  Ы: 'Y',
  Ь: '',
  Э: 'E',
  Ю: 'Yu',
  Я: 'Ya',
  Є: 'Ye',
  І: 'I',
  Ї: 'Yi',
  Ґ: 'G',
};

const GREEK_FOLDS: Record<string, string> = {
  α: 'a',
  β: 'v',
  γ: 'g',
  δ: 'd',
  ε: 'e',
  ζ: 'z',
  η: 'i',
  θ: 'th',
  ι: 'i',
  κ: 'k',
  λ: 'l',
  μ: 'm',
  ν: 'n',
  ξ: 'x',
  ο: 'o',
  π: 'p',
  ρ: 'r',
  σ: 's',
  ς: 's',
  τ: 't',
  υ: 'y',
  φ: 'f',
  χ: 'ch',
  ψ: 'ps',
  ω: 'o',
  Α: 'A',
  Β: 'V',
  Γ: 'G',
  Δ: 'D',
  Ε: 'E',
  Ζ: 'Z',
  Η: 'I',
  Θ: 'Th',
  Ι: 'I',
  Κ: 'K',
  Λ: 'L',
  Μ: 'M',
  Ν: 'N',
  Ξ: 'X',
  Ο: 'O',
  Π: 'P',
  Ρ: 'R',
  Σ: 'S',
  Τ: 'T',
  Υ: 'Y',
  Φ: 'F',
  Χ: 'Ch',
  Ψ: 'Ps',
  Ω: 'O',
};

const COMBINING_MARKS = /\p{M}/gu;
const NON_ASCII = /[^\x00-\x7F]/g;
// Accent marks only. Thai, Indic, Hebrew, Arabic and Hangul marks belong to their letters and are kept.
const ACCENT_MARKS = /[\u0300-\u036F\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE20-\uFE2F]/gu;
const HAS_ACCENT_MARK = /[\u0300-\u036F\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE20-\uFE2F]/u;
const LATIN_GREEK_CYRILLIC = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]*$/u;

/**
 * Plain mode removes accents from Latin, Greek and Cyrillic letters.
 * Letters from other scripts, such as Thai, Devanagari and Hangul, come back exactly as written.
 */
function stripAccents(ch: string): string {
  const decomposed = ch.normalize('NFD');
  if (!HAS_ACCENT_MARK.test(decomposed)) return ch;
  const base = decomposed.replace(ACCENT_MARKS, '');
  return LATIN_GREEK_CYRILLIC.test(base) ? base : ch;
}

/**
 * Romanize a single NFC codepoint according to mode and options.
 */
function mapCodepoint(cp: string, options: StripOptions): string {
  const romanize = options.mode === 'ascii' || options.mode === 'slug';
  let ch = BASE_FOLDS[cp] ?? cp;
  if (options.expandLigatures && ch in LIGATURE_FOLDS) {
    ch = LIGATURE_FOLDS[ch];
  }
  if (romanize && ch in CYRILLIC_FOLDS) {
    ch = CYRILLIC_FOLDS[ch];
  }

  // Romanizing modes remove every combining mark, because the output must be ASCII anyway.
  ch = romanize ? ch.normalize('NFD').replace(COMBINING_MARKS, '') : stripAccents(ch);

  if (romanize) {
    let greekOut = '';
    for (const part of ch) {
      greekOut += GREEK_FOLDS[part] ?? part;
    }
    ch = greekOut;
  }

  if (options.mode === 'ascii') {
    ch = ch.replace(NON_ASCII, '');
  }

  if (options.mode === 'slug' || options.lowercase) {
    ch = ch.toLowerCase();
  }

  return ch;
}

function processSlugLine(line: string, options: StripOptions): { text: string; changed: number } {
  const tokens: { orig: string; mapped: string }[] = [];
  for (const cp of line) {
    tokens.push({ orig: cp, mapped: mapCodepoint(cp, options) });
  }

  // Classify each mapped piece into alphanumeric vs separator runs.
  type Piece = { orig: string; char: string; isAlnum: boolean };
  const pieces: Piece[] = [];
  let changed = 0;

  for (const { orig, mapped } of tokens) {
    if (mapped.length === 0) {
      changed += 1;
      continue;
    }
    if (mapped.length === 1) {
      const isAlnum = /^[a-z0-9]$/.test(mapped);
      if (isAlnum) {
        if (mapped !== orig) changed += 1;
      }
      pieces.push({ orig, char: mapped, isAlnum });
      continue;
    }
    // Multi-char expansion (e.g. ß -> ss, ш -> sh): count once per original codepoint if it changed.
    let origChanged = mapped !== orig;
    if (origChanged) changed += 1;
    for (const c of mapped) {
      const isAlnum = /^[a-z0-9]$/.test(c);
      pieces.push({ orig: origChanged ? '' : orig, char: c, isAlnum });
    }
  }

  // Find first and last alnum piece so leading/trailing separators are trimmed cleanly.
  let firstAlnum = -1;
  let lastAlnum = -1;
  for (let i = 0; i < pieces.length; i += 1) {
    if (pieces[i].isAlnum) {
      if (firstAlnum === -1) firstAlnum = i;
      lastAlnum = i;
    }
  }

  if (firstAlnum === -1) {
    // Line has no [a-z0-9] characters; every non-empty original token that wasn't already counted was stripped.
    for (const p of pieces) {
      if (p.orig !== '') changed += 1;
    }
    return { text: '', changed };
  }

  let out = '';
  let i = 0;
  while (i < pieces.length) {
    if (pieces[i].isAlnum) {
      out += pieces[i].char;
      i += 1;
      continue;
    }

    // Collect contiguous non-alnum separator run.
    let j = i;
    let hasLiteralHyphen = false;
    let origCount = 0;
    while (j < pieces.length && !pieces[j].isAlnum) {
      if (pieces[j].orig === '-') hasLiteralHyphen = true;
      if (pieces[j].orig !== '') origCount += 1;
      j += 1;
    }

    if (i > firstAlnum && j <= lastAlnum) {
      out += '-';
      changed += hasLiteralHyphen ? origCount - 1 : origCount;
    } else {
      changed += origCount;
    }
    i = j;
  }

  return { text: out, changed };
}

function processLine(line: string, options: StripOptions): { text: string; changed: number } {
  const mappedUnits: { orig: string; mapped: string }[] = [];
  let changed = 0;

  for (const cp of line) {
    const mapped = mapCodepoint(cp, options);
    mappedUnits.push({ orig: cp, mapped });
  }

  if (!options.collapseSpaces) {
    let out = '';
    for (const { orig, mapped } of mappedUnits) {
      out += mapped;
      if (mapped !== orig) changed += 1;
    }
    return { text: out, changed };
  }

  // Flatten units into character slots while tracking whether a space/tab run started with ' '.
  const chars: { orig: string; char: string; countDiff: boolean }[] = [];
  for (const { orig, mapped } of mappedUnits) {
    if (mapped.length === 0) {
      changed += 1;
      continue;
    }
    if (mapped === orig) {
      chars.push({ orig, char: mapped, countDiff: false });
    } else if (mapped.length === 1) {
      chars.push({ orig, char: mapped, countDiff: true });
    } else {
      changed += 1;
      for (const c of mapped) {
        chars.push({ orig: '', char: c, countDiff: false });
      }
    }
  }

  const isSpaceOrTab = (c: string) => c === ' ' || c === '\t';
  let start = 0;
  while (start < chars.length && isSpaceOrTab(chars[start].char)) {
    changed += 1;
    start += 1;
  }
  let end = chars.length;
  while (end > start && isSpaceOrTab(chars[end - 1].char)) {
    changed += 1;
    end -= 1;
  }

  let out = '';
  let i = start;
  while (i < end) {
    if (!isSpaceOrTab(chars[i].char)) {
      out += chars[i].char;
      if (chars[i].countDiff) changed += 1;
      i += 1;
      continue;
    }

    let j = i;
    while (j < end && isSpaceOrTab(chars[j].char)) {
      j += 1;
    }
    // Emits one ' '; if first unit was already an unmodified ' ', it didn't change.
    out += ' ';
    const firstUnchangedSpace = chars[i].orig === ' ' && !chars[i].countDiff;
    changed += firstUnchangedSpace ? j - i - 1 : j - i;
    i = j;
  }

  return { text: out, changed };
}

/**
 * Strip diacritics, fold special Latin letters/ligatures, and optionally romanize Cyrillic/Greek or build URL slugs.
 */
export function stripDiacritics(input: string, options: StripOptions): StripResult {
  if (input.length > MAX_LENGTH) {
    throw new Error('limit');
  }

  const lines = input.normalize('NFC').split(/\r?\n/);
  const outLines: string[] = [];
  let changedChars = 0;

  for (const line of lines) {
    const processed =
      options.mode === 'slug' ? processSlugLine(line, options) : processLine(line, options);
    outLines.push(processed.text);
    changedChars += processed.changed;
  }

  const output = outLines.join('\n');
  return {
    output,
    changedChars,
    inputLength: input.length,
    outputLength: output.length,
  };
}
