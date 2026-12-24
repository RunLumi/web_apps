export type QuoteMode = 'straighten' | 'smarten';
export type QuoteStyle = 'english' | 'french' | 'german';

export type QuoteOptions = {
  mode?: QuoteMode;
  style?: QuoteStyle;
  convertDashes?: boolean;
  convertEllipsis?: boolean;
  convertSpaces?: boolean;
};

export type QuoteCounts = {
  doubleQuotes: number;
  singleQuotes: number;
  dashes: number;
  ellipses: number;
  spaces: number;
  total: number;
};

export type QuoteResult = {
  output: string;
  counts: QuoteCounts;
};

export const MAX_INPUT_BYTES = 500_000;

export const DEFAULT_SAMPLE = '\u201CHello,\u00A0world!\u201D \u2014 it\u2019s a \u2018test\u2019\u2026';
export const SMARTEN_SAMPLE = '"Hello, world!" -- it\'s a \'test\' from the \'90s...';

const utf8Encoder = new TextEncoder();

const SMART_DOUBLE_RE = /[\u201C\u201D\u201E\u201F\u00AB\u00BB]/g;
const SMART_SINGLE_RE = /[\u2018\u2019\u201A\u201B\u2039\u203A]/g;
// Hyphen, non-breaking hyphen, figure, en, em and horizontal bar; not the minus sign (U+2212).
const DASH_RE = /[\u2010-\u2015]/g;
const ELLIPSIS_RE = /\u2026/g;
const EXOTIC_SPACE_RE = /[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g;

const WORD_CHAR_RE = /[\p{L}\p{N}]/u;
const OPENING_BEFORE_RE = /[\s(\[{<\u2013\u2014\u201C\u2018\u201E\u201A\u00AB\u2039]/;
const ELIDED_YEAR_RE = /^\d{2}s?(?![\p{L}\p{N}'])/iu;
const ELIDED_WORD_RE =
  /^(?:tis|twas|twere|twill|twould|em|til|cause|bout|round|scuse|sup|allo|fraid|neath|gainst|mid|mongst)(?![\p{L}\p{N}])/iu;
const N_CONTRACTION_RE = /^n'(?![\p{L}\p{N}])/iu;

type StylePair = {
  openDouble: string;
  closeDouble: string;
  openSingle: string;
  closeSingle: string;
  padGuillemets?: boolean;
};

const QUOTE_STYLES: Record<QuoteStyle, StylePair> = {
  english: {
    openDouble: '\u201C',
    closeDouble: '\u201D',
    openSingle: '\u2018',
    closeSingle: '\u2019',
  },
  french: {
    openDouble: '\u00AB\u00A0',
    closeDouble: '\u00A0\u00BB',
    openSingle: '\u2039\u00A0',
    closeSingle: '\u00A0\u203A',
    padGuillemets: true,
  },
  german: {
    openDouble: '\u201E',
    closeDouble: '\u201C',
    openSingle: '\u201A',
    closeSingle: '\u2018',
  },
};

const APOSTROPHE = '\u2019';
const EM_DASH = '\u2014';
const ELLIPSIS = '\u2026';

export class InputTooLargeError extends RangeError {
  readonly bytes: number;
  readonly maxBytes: number;

  constructor(bytes: number, maxBytes = MAX_INPUT_BYTES) {
    super(`Input exceeds maximum size of ${maxBytes} bytes (${bytes} bytes provided).`);
    this.name = 'InputTooLargeError';
    this.bytes = bytes;
    this.maxBytes = maxBytes;
  }
}

export function getUtf8ByteLength(text: string): number {
  return utf8Encoder.encode(text).length;
}

function assertWithinLimit(input: string): void {
  if (input.length > MAX_INPUT_BYTES) {
    throw new InputTooLargeError(getUtf8ByteLength(input), MAX_INPUT_BYTES);
  }
  if (input.length * 3 > MAX_INPUT_BYTES) {
    const bytes = getUtf8ByteLength(input);
    if (bytes > MAX_INPUT_BYTES) {
      throw new InputTooLargeError(bytes, MAX_INPUT_BYTES);
    }
  }
}

function emptyCounts(): QuoteCounts {
  return {
    doubleQuotes: 0,
    singleQuotes: 0,
    dashes: 0,
    ellipses: 0,
    spaces: 0,
    total: 0,
  };
}

function finalizeCounts(counts: QuoteCounts): QuoteCounts {
  counts.total =
    counts.doubleQuotes +
    counts.singleQuotes +
    counts.dashes +
    counts.ellipses +
    counts.spaces;
  return counts;
}

function straightenText(input: string, options: Required<QuoteOptions>): QuoteResult {
  const counts = emptyCounts();
  let output = input.replace(SMART_DOUBLE_RE, () => {
    counts.doubleQuotes += 1;
    return '"';
  });

  output = output.replace(SMART_SINGLE_RE, () => {
    counts.singleQuotes += 1;
    return "'";
  });

  if (options.convertDashes) {
    output = output.replace(DASH_RE, (ch) => {
      counts.dashes += 1;
      return ch === '\u2014' || ch === '\u2015' ? '--' : '-';
    });
  }

  if (options.convertEllipsis) {
    output = output.replace(ELLIPSIS_RE, () => {
      counts.ellipses += 1;
      return '...';
    });
  }

  if (options.convertSpaces) {
    output = output.replace(EXOTIC_SPACE_RE, () => {
      counts.spaces += 1;
      return ' ';
    });
  }

  return { output, counts: finalizeCounts(counts) };
}

function isLeadingApostrophe(rest: string): boolean {
  return (
    ELIDED_YEAR_RE.test(rest) ||
    ELIDED_WORD_RE.test(rest) ||
    N_CONTRACTION_RE.test(rest)
  );
}

function smartenText(input: string, options: Required<QuoteOptions>): QuoteResult {
  const counts = emptyCounts();
  const pair = QUOTE_STYLES[options.style];
  const out: string[] = [];

  let i = 0;
  let prevWasOpeningQuote = false;
  let singleOpen = false;
  let doubleOpen = false;

  const isOpeningContext = (prev: string | undefined): boolean => {
    if (prev === undefined) return true;
    if (prevWasOpeningQuote) return true;
    if (OPENING_BEFORE_RE.test(prev)) return true;
    // Straight hyphen at start of token or after whitespace (e.g., --'word')
    if (prev === '-') return true;
    return false;
  };

  while (i < input.length) {
    const ch = input[i];

    // Paragraph break resets open quote state to avoid carrying mistakes across paragraphs.
    if (ch === '\n' && input[i + 1] === '\n') {
      singleOpen = false;
      doubleOpen = false;
      prevWasOpeningQuote = false;
      out.push('\n\n');
      i += 2;
      continue;
    }

    if (options.convertEllipsis && ch === '.' && input[i + 1] === '.' && input[i + 2] === '.') {
      out.push(ELLIPSIS);
      counts.ellipses += 1;
      prevWasOpeningQuote = false;
      i += 3;
      continue;
    }

    if (options.convertDashes && ch === '-' && input[i + 1] === '-') {
      const step = input[i + 2] === '-' ? 3 : 2;
      out.push(EM_DASH);
      counts.dashes += 1;
      prevWasOpeningQuote = false;
      i += step;
      continue;
    }

    const prev = i > 0 ? input[i - 1] : undefined;
    const next = i + 1 < input.length ? input[i + 1] : undefined;

    if (ch === '"') {
      // An elision before a quoted word (l'"amour", dell'"opera") also opens the quote.
      const afterElision =
        (prev === "'" || prev === APOSTROPHE) &&
        WORD_CHAR_RE.test(input[i - 2] ?? '') &&
        WORD_CHAR_RE.test(next ?? '');
      const opening = !doubleOpen && (isOpeningContext(prev) || afterElision);
      if (opening) {
        out.push(pair.openDouble);
        doubleOpen = true;
        prevWasOpeningQuote = true;
        counts.doubleQuotes += 1;
        // Avoid double spacing when French guillemets add NBSP inside quotes.
        if (pair.padGuillemets && (next === ' ' || next === '\u00A0')) {
          i += 2;
          continue;
        }
      } else {
        if (pair.padGuillemets && out.length > 0 && (out[out.length - 1] === ' ' || out[out.length - 1] === '\u00A0')) {
          out.pop();
        }
        out.push(pair.closeDouble);
        doubleOpen = false;
        prevWasOpeningQuote = false;
        counts.doubleQuotes += 1;
      }
      i += 1;
      continue;
    }

    if (ch === "'") {
      const prevIsWord = prev !== undefined && WORD_CHAR_RE.test(prev);
      const nextIsWord = next !== undefined && WORD_CHAR_RE.test(next);
      const opening = isOpeningContext(prev);

      if (prevIsWord && nextIsWord) {
        // Mid-word contraction or possessive: don't, it's, O'Brien, l'ami
        out.push(APOSTROPHE);
        prevWasOpeningQuote = false;
      } else if (opening && isLeadingApostrophe(input.slice(i + 1))) {
        // Leading elision: '90s, '00s, 'tis, 'em, 'n'
        out.push(APOSTROPHE);
        prevWasOpeningQuote = false;
      } else if (!singleOpen && opening && next !== undefined && (pair.padGuillemets || !/\s/.test(next))) {
        out.push(pair.openSingle);
        singleOpen = true;
        prevWasOpeningQuote = true;
        if (pair.padGuillemets && (next === ' ' || next === '\u00A0')) {
          counts.singleQuotes += 1;
          i += 2;
          continue;
        }
      } else if (singleOpen) {
        if (pair.padGuillemets && out.length > 0 && (out[out.length - 1] === ' ' || out[out.length - 1] === '\u00A0')) {
          out.pop();
        }
        out.push(pair.closeSingle);
        singleOpen = false;
        prevWasOpeningQuote = false;
      } else {
        // Trailing possessive (dogs', James') or unmatched apostrophe
        out.push(APOSTROPHE);
        prevWasOpeningQuote = false;
      }

      counts.singleQuotes += 1;
      i += 1;
      continue;
    }

    out.push(ch);
    prevWasOpeningQuote = false;
    i += 1;
  }

  return { output: out.join(''), counts: finalizeCounts(counts) };
}

export function convertQuotes(input: string, rawOptions: QuoteOptions = {}): QuoteResult {
  assertWithinLimit(input);

  const options: Required<QuoteOptions> = {
    mode: rawOptions.mode ?? 'straighten',
    style: rawOptions.style ?? 'english',
    convertDashes: rawOptions.convertDashes ?? true,
    convertEllipsis: rawOptions.convertEllipsis ?? true,
    convertSpaces: rawOptions.convertSpaces ?? true,
  };

  if (!input) {
    return { output: '', counts: emptyCounts() };
  }

  return options.mode === 'smarten'
    ? smartenText(input, options)
    : straightenText(input, options);
}
