export const MAX_INPUT_LENGTH = 5000;

export type NatoKind = 'letter' | 'digit' | 'symbol';
export type Separator = 'space' | 'hyphen' | 'newline';

export type NatoEntry = {
  char: string;
  word: string;
  radioWord: string;
  pronunciation: string;
  morse: string;
  kind: NatoKind;
  aliases?: readonly string[];
};

export type EncodeOptions = {
  useRadioDigits?: boolean;
  separator?: Separator;
  uppercase?: boolean;
  skipPunctuation?: boolean;
};

export type EncodedChar = {
  char: string;
  word: string;
  morse: string;
  pronunciation: string;
  kind: NatoKind | 'unknown';
};

export type EncodeResult = {
  output: string;
  groups: EncodedChar[][];
  charCount: number;
  wordCount: number;
  unknownCount: number;
  /** Each unrecognized character once, in order of first appearance. */
  unknownChars: string[];
  morseOutput: string;
};

export type DecodedToken = {
  token: string;
  char: string;
  morse: string;
  recognized: boolean;
  isWordBreak?: boolean;
};

export type DecodeResult = {
  text: string;
  groups: DecodedToken[][];
  tokens: DecodedToken[];
  recognizedCount: number;
  unknownTokens: string[];
};

export const NATO_LETTERS: readonly NatoEntry[] = [
  { char: 'A', word: 'Alfa', radioWord: 'Alfa', pronunciation: 'AL-FAH', morse: '.-', kind: 'letter', aliases: ['alpha'] },
  { char: 'B', word: 'Bravo', radioWord: 'Bravo', pronunciation: 'BRAH-VOH', morse: '-...', kind: 'letter' },
  { char: 'C', word: 'Charlie', radioWord: 'Charlie', pronunciation: 'CHAR-LEE', morse: '-.-.', kind: 'letter' },
  { char: 'D', word: 'Delta', radioWord: 'Delta', pronunciation: 'DELL-TAH', morse: '-..', kind: 'letter' },
  { char: 'E', word: 'Echo', radioWord: 'Echo', pronunciation: 'ECK-OH', morse: '.', kind: 'letter' },
  { char: 'F', word: 'Foxtrot', radioWord: 'Foxtrot', pronunciation: 'FOKS-TROT', morse: '..-.', kind: 'letter' },
  { char: 'G', word: 'Golf', radioWord: 'Golf', pronunciation: 'GOLF', morse: '--.', kind: 'letter' },
  { char: 'H', word: 'Hotel', radioWord: 'Hotel', pronunciation: 'HOH-TELL', morse: '....', kind: 'letter' },
  { char: 'I', word: 'India', radioWord: 'India', pronunciation: 'IN-DEE-AH', morse: '..', kind: 'letter' },
  { char: 'J', word: 'Juliett', radioWord: 'Juliett', pronunciation: 'JEW-LEE-ETT', morse: '.---', kind: 'letter', aliases: ['juliet'] },
  { char: 'K', word: 'Kilo', radioWord: 'Kilo', pronunciation: 'KEY-LOH', morse: '-.-', kind: 'letter' },
  { char: 'L', word: 'Lima', radioWord: 'Lima', pronunciation: 'LEE-MAH', morse: '.-..', kind: 'letter' },
  { char: 'M', word: 'Mike', radioWord: 'Mike', pronunciation: 'MIKE', morse: '--', kind: 'letter' },
  { char: 'N', word: 'November', radioWord: 'November', pronunciation: 'NO-VEM-BER', morse: '-.', kind: 'letter' },
  { char: 'O', word: 'Oscar', radioWord: 'Oscar', pronunciation: 'OSS-CAH', morse: '---', kind: 'letter' },
  { char: 'P', word: 'Papa', radioWord: 'Papa', pronunciation: 'PAH-PAH', morse: '.--.', kind: 'letter' },
  { char: 'Q', word: 'Quebec', radioWord: 'Quebec', pronunciation: 'KEH-BECK', morse: '--.-', kind: 'letter' },
  { char: 'R', word: 'Romeo', radioWord: 'Romeo', pronunciation: 'ROW-ME-OH', morse: '.-.', kind: 'letter' },
  { char: 'S', word: 'Sierra', radioWord: 'Sierra', pronunciation: 'SEE-AIR-RAH', morse: '...', kind: 'letter' },
  { char: 'T', word: 'Tango', radioWord: 'Tango', pronunciation: 'TANG-GO', morse: '-', kind: 'letter' },
  { char: 'U', word: 'Uniform', radioWord: 'Uniform', pronunciation: 'YOU-NEE-FORM', morse: '..-', kind: 'letter' },
  { char: 'V', word: 'Victor', radioWord: 'Victor', pronunciation: 'VIK-TAH', morse: '...-', kind: 'letter' },
  { char: 'W', word: 'Whiskey', radioWord: 'Whiskey', pronunciation: 'WISS-KEY', morse: '.--', kind: 'letter' },
  { char: 'X', word: 'X-ray', radioWord: 'X-ray', pronunciation: 'ECKS-RAY', morse: '-..-', kind: 'letter', aliases: ['xray'] },
  { char: 'Y', word: 'Yankee', radioWord: 'Yankee', pronunciation: 'YANG-KEY', morse: '-.--', kind: 'letter' },
  { char: 'Z', word: 'Zulu', radioWord: 'Zulu', pronunciation: 'ZOO-LOO', morse: '--..', kind: 'letter' },
];

export const NATO_DIGITS: readonly NatoEntry[] = [
  { char: '0', word: 'Zero', radioWord: 'Zero', pronunciation: 'ZE-RO', morse: '-----', kind: 'digit' },
  { char: '1', word: 'One', radioWord: 'One', pronunciation: 'WUN', morse: '.----', kind: 'digit' },
  { char: '2', word: 'Two', radioWord: 'Two', pronunciation: 'TOO', morse: '..---', kind: 'digit' },
  { char: '3', word: 'Three', radioWord: 'Tree', pronunciation: 'TREE', morse: '...--', kind: 'digit', aliases: ['tree'] },
  { char: '4', word: 'Four', radioWord: 'Fower', pronunciation: 'FOW-ER', morse: '....-', kind: 'digit', aliases: ['fower'] },
  { char: '5', word: 'Five', radioWord: 'Fife', pronunciation: 'FIFE', morse: '.....', kind: 'digit', aliases: ['fife'] },
  { char: '6', word: 'Six', radioWord: 'Six', pronunciation: 'SIX', morse: '-....', kind: 'digit' },
  { char: '7', word: 'Seven', radioWord: 'Seven', pronunciation: 'SEV-EN', morse: '--...', kind: 'digit' },
  { char: '8', word: 'Eight', radioWord: 'Ait', pronunciation: 'AIT', morse: '---..', kind: 'digit', aliases: ['ait'] },
  { char: '9', word: 'Nine', radioWord: 'Niner', pronunciation: 'NIN-ER', morse: '----.', kind: 'digit', aliases: ['niner'] },
];

export const NATO_SYMBOLS: readonly NatoEntry[] = [
  { char: '-', word: 'Dash', radioWord: 'Dash', pronunciation: 'DASH', morse: '-....-', kind: 'symbol', aliases: ['hyphen', 'minus'] },
  { char: '.', word: 'Dot', radioWord: 'Dot', pronunciation: 'DOT', morse: '.-.-.-', kind: 'symbol', aliases: ['period', 'stop', 'decimal'] },
  { char: '/', word: 'Slash', radioWord: 'Slash', pronunciation: 'SLASH', morse: '-..-.', kind: 'symbol', aliases: ['stroke'] },
  { char: '@', word: 'At', radioWord: 'At', pronunciation: 'AT', morse: '.--.-.', kind: 'symbol', aliases: ['at-sign'] },
  { char: '_', word: 'Underscore', radioWord: 'Underscore', pronunciation: 'UN-DER-SCORE', morse: '..--.-', kind: 'symbol' },
  { char: '+', word: 'Plus', radioWord: 'Plus', pronunciation: 'PLUS', morse: '.-.-.', kind: 'symbol' },
  { char: '=', word: 'Equals', radioWord: 'Equals', pronunciation: 'EE-KWULS', morse: '-...-', kind: 'symbol', aliases: ['equal'] },
  { char: ',', word: 'Comma', radioWord: 'Comma', pronunciation: 'COM-MAH', morse: '--..--', kind: 'symbol' },
  { char: ':', word: 'Colon', radioWord: 'Colon', pronunciation: 'COH-LON', morse: '---...', kind: 'symbol' },
  { char: ';', word: 'Semicolon', radioWord: 'Semicolon', pronunciation: 'SEM-EE-COH-LON', morse: '-.-.-.', kind: 'symbol' },
  { char: '?', word: 'Question', radioWord: 'Question', pronunciation: 'KWES-CHUN', morse: '..--..', kind: 'symbol', aliases: ['question-mark'] },
  { char: '!', word: 'Exclamation', radioWord: 'Exclamation', pronunciation: 'EKS-KLAH-MAY-SHUN', morse: '-.-.--', kind: 'symbol', aliases: ['exclamation-mark'] },
  { char: "'", word: 'Apostrophe', radioWord: 'Apostrophe', pronunciation: 'AH-POS-TRO-FEE', morse: '.----.', kind: 'symbol' },
  { char: '"', word: 'Quote', radioWord: 'Quote', pronunciation: 'KWOHT', morse: '.-..-.', kind: 'symbol', aliases: ['quotation'] },
  { char: '(', word: 'Open-Paren', radioWord: 'Open-Paren', pronunciation: 'OH-PEN PAH-REN', morse: '-.--.', kind: 'symbol', aliases: ['left-paren'] },
  { char: ')', word: 'Close-Paren', radioWord: 'Close-Paren', pronunciation: 'KLOHZ PAH-REN', morse: '-.--.-', kind: 'symbol', aliases: ['right-paren'] },
  { char: '&', word: 'Ampersand', radioWord: 'Ampersand', pronunciation: 'AM-PER-SAND', morse: '.-...', kind: 'symbol' },
  { char: '$', word: 'Dollar', radioWord: 'Dollar', pronunciation: 'DOL-LAR', morse: '...-..-', kind: 'symbol' },
  { char: '#', word: 'Hash', radioWord: 'Hash', pronunciation: 'HASH', morse: '', kind: 'symbol', aliases: ['pound'] },
  { char: '*', word: 'Asterisk', radioWord: 'Asterisk', pronunciation: 'AS-TER-ISK', morse: '', kind: 'symbol', aliases: ['star'] },
  { char: '%', word: 'Percent', radioWord: 'Percent', pronunciation: 'PER-SENT', morse: '', kind: 'symbol' },
  { char: '\\', word: 'Backslash', radioWord: 'Backslash', pronunciation: 'BACK-SLASH', morse: '', kind: 'symbol' },
  { char: '~', word: 'Tilde', radioWord: 'Tilde', pronunciation: 'TIL-DAH', morse: '', kind: 'symbol' },
  { char: '^', word: 'Caret', radioWord: 'Caret', pronunciation: 'KAIR-ET', morse: '', kind: 'symbol' },
  { char: '<', word: 'Less-Than', radioWord: 'Less-Than', pronunciation: 'LESS THAN', morse: '', kind: 'symbol' },
  { char: '>', word: 'Greater-Than', radioWord: 'Greater-Than', pronunciation: 'GRAY-TER THAN', morse: '', kind: 'symbol' },
  { char: '[', word: 'Open-Bracket', radioWord: 'Open-Bracket', pronunciation: 'OH-PEN BRACK-ET', morse: '', kind: 'symbol' },
  { char: ']', word: 'Close-Bracket', radioWord: 'Close-Bracket', pronunciation: 'KLOHZ BRACK-ET', morse: '', kind: 'symbol' },
  { char: '{', word: 'Open-Brace', radioWord: 'Open-Brace', pronunciation: 'OH-PEN BRAYCE', morse: '', kind: 'symbol' },
  { char: '}', word: 'Close-Brace', radioWord: 'Close-Brace', pronunciation: 'KLOHZ BRAYCE', morse: '', kind: 'symbol' },
  { char: '|', word: 'Pipe', radioWord: 'Pipe', pronunciation: 'PIPE', morse: '', kind: 'symbol' },
];

export const NATO_REFERENCE: readonly NatoEntry[] = [...NATO_LETTERS, ...NATO_DIGITS];

const CHAR_MAP = new Map<string, NatoEntry>();
const WORD_MAP = new Map<string, NatoEntry>();

for (const entry of [...NATO_LETTERS, ...NATO_DIGITS, ...NATO_SYMBOLS]) {
  CHAR_MAP.set(entry.char, entry);
  WORD_MAP.set(entry.word.toLowerCase(), entry);
  WORD_MAP.set(entry.radioWord.toLowerCase(), entry);
  if (entry.aliases) {
    for (const alias of entry.aliases) {
      WORD_MAP.set(alias.toLowerCase(), entry);
    }
  }
}

// Typographic quotes and dashes that phone keyboards and word processors substitute for ASCII.
const LOOKALIKES: Readonly<Record<string, string>> = {
  '\u2018': "'",
  '\u2019': "'",
  '\u201C': '"',
  '\u201D': '"',
  '\u2010': '-',
  '\u2011': '-',
  '\u2012': '-',
  '\u2013': '-',
  '\u2014': '-',
  '\u2212': '-',
};

export function getNatoEntry(char: string): NatoEntry | undefined {
  if (!char) return undefined;
  const direct = CHAR_MAP.get((LOOKALIKES[char] ?? char).toUpperCase());
  if (direct) return direct;
  // An accented Latin letter is spelled as its base letter. Only letters: '≠' must not become '='.
  const base = char.normalize('NFD').replace(/\p{M}/gu, '');
  return /^[a-z]$/i.test(base) ? CHAR_MAP.get(base.toUpperCase()) : undefined;
}

export function encodeNato(input: string, options: EncodeOptions = {}): EncodeResult {
  if (input.length > MAX_INPUT_LENGTH) {
    throw new Error('INPUT_TOO_LONG');
  }

  const {
    useRadioDigits = false,
    separator = 'space',
    uppercase = false,
    skipPunctuation = false,
  } = options;

  // NFC joins a letter and a separate combining accent into one character.
  const trimmed = input.normalize('NFC').trim();
  if (!trimmed) {
    return {
      output: '',
      groups: [],
      charCount: 0,
      wordCount: 0,
      unknownCount: 0,
      unknownChars: [],
      morseOutput: '',
    };
  }

  const rawWords = trimmed.split(/\s+/);
  const groups: EncodedChar[][] = [];
  let charCount = 0;
  let unknownCount = 0;
  const unknownChars = new Set<string>();

  for (const rawWord of rawWords) {
    const group: EncodedChar[] = [];
    for (const ch of Array.from(rawWord)) {
      const entry = getNatoEntry(ch);
      if (entry) {
        if (entry.kind === 'symbol' && skipPunctuation) {
          continue;
        }
        const chosenWord = entry.kind === 'digit' && useRadioDigits ? entry.radioWord : entry.word;
        group.push({
          char: ch,
          word: uppercase ? chosenWord.toUpperCase() : chosenWord,
          morse: entry.morse,
          pronunciation: entry.pronunciation,
          kind: entry.kind,
        });
        charCount++;
      } else {
        if (skipPunctuation) {
          continue;
        }
        group.push({
          char: ch,
          word: ch,
          morse: '',
          pronunciation: '',
          kind: 'unknown',
        });
        charCount++;
        unknownCount++;
        unknownChars.add(ch);
      }
    }
    if (group.length > 0) {
      groups.push(group);
    }
  }

  let output = '';
  if (separator === 'space') {
    output = groups.map((g) => g.map((c) => c.word).join(' ')).join(' / ');
  } else if (separator === 'hyphen') {
    output = groups.map((g) => g.map((c) => c.word).join('-')).join(' / ');
  } else {
    output = groups.map((g) => g.map((c) => c.word).join('\n')).join('\n\n');
  }

  const morseOutput = groups
    .map((g) => g.map((c) => c.morse || c.char).join(' '))
    .join(' / ');

  return {
    output,
    groups,
    charCount,
    wordCount: groups.length,
    unknownCount,
    unknownChars: Array.from(unknownChars),
    morseOutput,
  };
}

function splitHyphenatedToken(raw: string): string[] {
  const lower = raw.toLowerCase();
  if (WORD_MAP.has(lower)) {
    return [raw];
  }
  if (!raw.includes('-')) {
    return [raw];
  }

  const parts = raw.split('-').filter((p) => p.length > 0);
  if (parts.length <= 1) {
    return [raw];
  }

  const result: string[] = [];
  let i = 0;
  while (i < parts.length) {
    if (i + 1 < parts.length) {
      const pair = `${parts[i]}-${parts[i + 1]}`;
      if (WORD_MAP.has(pair.toLowerCase())) {
        result.push(pair);
        i += 2;
        continue;
      }
    }
    result.push(parts[i]);
    i++;
  }
  return result;
}

export function decodeNato(input: string): DecodeResult {
  if (input.length > MAX_INPUT_LENGTH) {
    throw new Error('INPUT_TOO_LONG');
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return {
      text: '',
      groups: [],
      tokens: [],
      recognizedCount: 0,
      unknownTokens: [],
    };
  }

  // Split into word segments by blank lines (double newlines)
  const paragraphs = trimmed.split(/\r?\n[ \t]*\r?\n+/);
  const groups: DecodedToken[][] = [];
  const allTokens: DecodedToken[] = [];
  const unknownTokens: string[] = [];
  let recognizedCount = 0;

  for (const para of paragraphs) {
    const rawTokens = para.trim().split(/\s+/).filter(Boolean);
    let currentGroup: DecodedToken[] = [];

    for (const raw of rawTokens) {
      if (raw === '/' || raw === '|') {
        if (currentGroup.length > 0) {
          groups.push(currentGroup);
          currentGroup = [];
        }
        allTokens.push({
          token: raw,
          char: ' ',
          morse: '',
          recognized: true,
          isWordBreak: true,
        });
        continue;
      }

      // Pasted lists often carry commas or full stops; a lone mark stays as it is.
      // Word processors swap a hyphen between letters for a typographic one.
      const hyphened = raw.replace(/(?<=\p{L})[\u2010-\u2014\u2212](?=\p{L})/gu, '-');
      const subTokens = splitHyphenatedToken(hyphened.replace(/[,;.]+$/, '') || hyphened);
      for (const sub of subTokens) {
        const entry = WORD_MAP.get(sub.toLowerCase());
        if (entry) {
          const decoded: DecodedToken = {
            token: sub,
            char: entry.char,
            morse: entry.morse,
            recognized: true,
          };
          currentGroup.push(decoded);
          allTokens.push(decoded);
          recognizedCount++;
        } else {
          const decoded: DecodedToken = {
            token: sub,
            char: `[${sub}]`,
            morse: '',
            recognized: false,
          };
          currentGroup.push(decoded);
          allTokens.push(decoded);
          unknownTokens.push(sub);
        }
      }
    }

    if (currentGroup.length > 0) {
      groups.push(currentGroup);
    }
  }

  const text = groups.map((g) => g.map((t) => t.char).join('')).join(' ');

  return {
    text,
    groups,
    tokens: allTokens,
    recognizedCount,
    unknownTokens,
  };
}

/**
 * The text to show after switching modes. The typed text is kept unless converting it is lossless:
 * every word must be recognized, and the result must fit the input limit.
 */
export function carryOverInput(input: string, to: 'encode' | 'decode', useRadioDigits = false): string {
  if (input.length > MAX_INPUT_LENGTH) return input;
  if (to === 'decode') {
    const { output } = encodeNato(input, { useRadioDigits });
    return output.length > MAX_INPUT_LENGTH ? input : output;
  }
  const { text, recognizedCount, unknownTokens } = decodeNato(input);
  return recognizedCount > 0 && unknownTokens.length === 0 ? text : input;
}
