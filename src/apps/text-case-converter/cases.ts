export const MAX_INPUT_BYTES = 500_000;
export const MAX_ACRONYM_LIST = 200;

export const DEFAULT_SAMPLE =
  'the quick brown fox and the API guide for building fast web apps';

export const DEFAULT_ACRONYMS: string[] = [
  'API',
  'HTML',
  'JSON',
  'URL',
  'SQL',
  'ID',
  'CSS',
  'XML',
  'HTTP',
  'HTTPS',
  'UI',
  'UX',
  'iOS',
  'GitHub',
];

export const DEFAULT_ACRONYMS_TEXT: string = DEFAULT_ACRONYMS.join(', ');

export type CaseMode =
  | 'title-ap'
  | 'title-chicago'
  | 'title-apa'
  | 'sentence'
  | 'upper'
  | 'lower'
  | 'alternating'
  | 'inverse'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'screaming-snake'
  | 'kebab'
  | 'train'
  | 'dot'
  | 'path';

export type CaseGroup = 'editorial' | 'developer';

export interface CaseTransformMeta {
  id: CaseMode;
  group: CaseGroup;
}

export const CASE_TRANSFORMS: CaseTransformMeta[] = [
  { id: 'title-ap', group: 'editorial' },
  { id: 'title-chicago', group: 'editorial' },
  { id: 'title-apa', group: 'editorial' },
  { id: 'sentence', group: 'editorial' },
  { id: 'upper', group: 'editorial' },
  { id: 'lower', group: 'editorial' },
  { id: 'alternating', group: 'editorial' },
  { id: 'inverse', group: 'editorial' },
  { id: 'camel', group: 'developer' },
  { id: 'pascal', group: 'developer' },
  { id: 'snake', group: 'developer' },
  { id: 'screaming-snake', group: 'developer' },
  { id: 'kebab', group: 'developer' },
  { id: 'train', group: 'developer' },
  { id: 'dot', group: 'developer' },
  { id: 'path', group: 'developer' },
];

export interface ConvertOptions {
  mode: CaseMode;
  preserveAcronyms: boolean;
  acronyms: string[];
  transliterate: boolean;
  perLine: boolean;
}

export interface TextStats {
  words: number;
  characters: number;
  lines: number;
  changedChars: number;
}

export interface ConvertOutput {
  output: string;
  stats: TextStats;
}

export type ConvertError = 'input_too_large' | 'too_many_acronyms';

export type ConvertResult =
  | { ok: true; value: ConvertOutput }
  | { ok: false; error: ConvertError };

export interface AllFormatItem {
  mode: CaseMode;
  group: CaseGroup;
  output: string;
}

export type AllFormatsResult =
  | { ok: true; items: AllFormatItem[]; stats: TextStats }
  | { ok: false; error: ConvertError };

export type ParseAcronymsResult =
  | { ok: true; list: string[] }
  | { ok: false; error: 'too_many_acronyms' };

const SPECIAL_ASCII_MAP: Record<string, string> = {
  đ: 'd',
  Đ: 'D',
  ł: 'l',
  Ł: 'L',
  ß: 'ss',
  ẞ: 'SS',
  ø: 'o',
  Ø: 'O',
  æ: 'ae',
  Æ: 'AE',
  œ: 'oe',
  Œ: 'OE',
  þ: 'th',
  Þ: 'TH',
  ð: 'd',
  Ð: 'D',
  ı: 'i',
  İ: 'I',
};

const ARTICLES_AND_CONJUNCTIONS: ReadonlySet<string> = new Set([
  'a',
  'an',
  'the',
  'and',
  'but',
  'for',
  'nor',
  'or',
  'so',
  'yet',
]);

const SHORT_PREPOSITIONS: ReadonlySet<string> = new Set([
  'as',
  'at',
  'by',
  'for',
  'in',
  'of',
  'on',
  'per',
  'to',
  'up',
  'via',
]);

const LONG_PREPOSITIONS: ReadonlySet<string> = new Set([
  'about',
  'above',
  'across',
  'after',
  'against',
  'along',
  'amid',
  'among',
  'around',
  'atop',
  'before',
  'behind',
  'below',
  'beneath',
  'beside',
  'between',
  'beyond',
  'despite',
  'down',
  'during',
  'except',
  'from',
  'inside',
  'into',
  'like',
  'near',
  'onto',
  'outside',
  'over',
  'past',
  'plus',
  'save',
  'since',
  'than',
  'through',
  'toward',
  'towards',
  'under',
  'until',
  'upon',
  'versus',
  'with',
  'within',
  'without',
]);

const AP_MINOR_WORDS: ReadonlySet<string> = new Set([
  ...ARTICLES_AND_CONJUNCTIONS,
  ...SHORT_PREPOSITIONS,
]);

const APA_MINOR_WORDS: ReadonlySet<string> = new Set([
  ...ARTICLES_AND_CONJUNCTIONS,
  ...SHORT_PREPOSITIONS,
]);

const CHICAGO_MINOR_WORDS: ReadonlySet<string> = new Set([
  ...ARTICLES_AND_CONJUNCTIONS,
  ...SHORT_PREPOSITIONS,
  ...LONG_PREPOSITIONS,
]);

// Dot-separated initialisms ("e.g.", "i.e.", "U.S.A.", "a.m.") are one token, so their
// letters are not capitalised one by one. The final dot is left out when a capital letter
// follows ("at 6 a.m. Then"), so that sentence boundary still resets capitalisation.
const INITIALISM_REGEX = /^\p{L}(?:\.\p{L})+\.?$/u;
const WORD_COUNT_REGEX =
  /\p{L}(?:\.\p{L})+(?:\.(?!\s+\p{Lu}))?(?![\p{L}\p{N}])|[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const LETTER_REGEX = /\p{L}/u;
const WORD_CHAR_REGEX = /[\p{L}\p{N}]/u;
const WORD_TOKEN_REGEX =
  /\p{L}(?:\.\p{L})+(?:\.(?!\s+\p{Lu}))?(?![\p{L}\p{N}])|[\p{L}\p{N}]+(?:['’\-–][\p{L}\p{N}]+)*/gu;
const SENTENCE_RESET_REGEX = /[.!?\n]/;
const TITLE_RESET_REGEX = /[:.!?—\n]/;

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function transliterateToAscii(text: string): string {
  let mapped = '';
  for (const ch of text) {
    mapped += SPECIAL_ASCII_MAP[ch] ?? ch;
  }
  return mapped.normalize('NFD').replace(/\p{M}/gu, '');
}

export function parseAcronymList(raw: string): ParseAcronymsResult {
  const parts = raw
    .split(/[,;\s]+/)
    .map((item: string) => item.trim())
    .filter((item: string) => item.length > 0);
  const seen: Set<string> = new Set();
  const list: string[] = [];
  for (const item of parts) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(item);
    if (list.length > MAX_ACRONYM_LIST) {
      return { ok: false, error: 'too_many_acronyms' };
    }
  }
  return { ok: true, list };
}

function buildAcronymMap(acronyms: string[]): Map<string, string> {
  const map: Map<string, string> = new Map();
  for (const item of acronyms) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!map.has(key)) {
      map.set(key, trimmed);
    }
  }
  return map;
}

function capitalizeWord(word: string): string {
  const chars = Array.from(word);
  if (chars.length === 0) return '';
  const first = chars[0] ?? '';
  return first.toUpperCase() + chars.slice(1).join('').toLowerCase();
}

/**
 * An initialism that already has capitals ("U.S.A.") keeps them. A lowercase one ("e.g.")
 * stays lowercase, except at the start of a sentence or title, where only its first letter
 * is capitalised ("E.g.").
 */
function applyInitialism(token: string, capitalise: boolean): string {
  if (/\p{Lu}/u.test(token) || !capitalise) return token;
  const chars = Array.from(token);
  return (chars[0] ?? '').toUpperCase() + chars.slice(1).join('');
}

function countWords(text: string): number {
  const matches = text.match(WORD_COUNT_REGEX);
  return matches ? matches.length : 0;
}

function countLines(text: string): number {
  if (text.length === 0) return 0;
  return text.split(/\r\n|\r|\n/).length;
}

/**
 * Counts edits in one pass. A case change, a letter replaced by another letter, or a separator
 * replaced by another separator counts once. A separator removed or inserted by a developer format
 * counts once too, so "the quick brown" becomes "theQuickBrown" with 4 changes, not 12 shifted positions.
 */
function countChangedChars(original: string, converted: string): number {
  const a = Array.from(original);
  const b = Array.from(converted);
  let i = 0;
  let j = 0;
  let changes = 0;
  while (i < a.length && j < b.length) {
    const x = a[i];
    const y = b[j];
    if (x === y) {
      i += 1;
      j += 1;
    } else if (!WORD_CHAR_REGEX.test(x) && !WORD_CHAR_REGEX.test(y)) {
      changes += 1;
      i += 1;
      j += 1;
    } else if (!WORD_CHAR_REGEX.test(x)) {
      changes += 1;
      i += 1;
    } else if (!WORD_CHAR_REGEX.test(y)) {
      changes += 1;
      j += 1;
    } else {
      changes += 1;
      i += 1;
      j += 1;
    }
  }
  return changes + (a.length - i) + (b.length - j);
}

export function computeStats(original: string, converted: string): TextStats {
  return {
    words: countWords(original),
    characters: Array.from(original).length,
    lines: countLines(original),
    changedChars: countChangedChars(original, converted),
  };
}

interface ProtectedSpan {
  start: number;
  end: number;
  text: string;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Finds protected words such as iOS or GitHub, which the camelCase splitter would otherwise
 * break apart. A match must not begin or end inside a longer word: "radios" does not carry
 * "iOS", "IDEAL" does not carry "ID", and "userID" and "myGitHub" do carry theirs.
 */
function findProtectedSpans(source: string, protectedWords: readonly string[]): ProtectedSpan[] {
  const words = Array.from(
    new Set(
      protectedWords.map((word) => word.normalize('NFC').trim()).filter((word) => word.length > 0),
    ),
  ).sort((a, b) => b.length - a.length);
  if (words.length === 0) return [];

  const pattern = new RegExp(words.map(escapeRegExp).join('|'), 'giu');
  const spans: ProtectedSpan[] = [];
  let match: RegExpExecArray | null = pattern.exec(source);
  while (match !== null) {
    const text = match[0];
    const start = match.index;
    const end = start + text.length;
    const before = start > 0 ? source.charAt(start - 1) : '';
    const after = end < source.length ? source.charAt(end) : '';
    const beforeIsCamelBoundary = /^\p{Lu}/u.test(text) && /[\p{Ll}\p{N}]/u.test(before);
    // A brand written with its exact casing and internal capitals ("iOS", "GitHub") may follow any letter.
    const isBrand = words.includes(text) && /\p{Ll}/u.test(text) && /\p{Lu}/u.test(text.slice(1));
    const startsAtBoundary =
      before === '' || !WORD_CHAR_REGEX.test(before) || beforeIsCamelBoundary || isBrand;
    let endsAtBoundary = true;
    if (/\p{Ll}/u.test(after)) {
      endsAtBoundary = false;
    } else if (/\p{Lu}/u.test(after)) {
      endsAtBoundary = /[\p{Ll}\p{N}]$/u.test(text) || /\p{Ll}/u.test(source.charAt(end + 1));
    }
    if (startsAtBoundary && endsAtBoundary) {
      spans.push({ start, end, text });
    } else {
      pattern.lastIndex = start + 1;
    }
    match = pattern.exec(source);
  }
  return spans;
}

function splitIdentifierWords(text: string): string[] {
  const cleaned = text
    .replace(/['’]/g, '')
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2');
  const matches = cleaned.match(/[\p{L}\p{N}]+/gu);
  return matches ? matches : [];
}

/**
 * Unicode-aware identifier tokenizer.
 * Splits camelCase, PascalCase, acronyms like HTMLParser, and non-alphanumeric separators.
 * Protected words are kept whole, so "buildForiOS" with iOS protected yields "build", "For", "iOS".
 */
export function tokenizeWords(
  text: string,
  transliterate = false,
  protectedWords: readonly string[] = [],
): string[] {
  const source = transliterate ? transliterateToAscii(text) : text.normalize('NFC');
  const tokens: string[] = [];
  let cursor = 0;
  for (const span of findProtectedSpans(source, protectedWords)) {
    for (const word of splitIdentifierWords(source.slice(cursor, span.start))) tokens.push(word);
    tokens.push(span.text);
    cursor = span.end;
  }
  for (const word of splitIdentifierWords(source.slice(cursor))) tokens.push(word);
  return tokens;
}

function isMinorWord(word: string, style: 'title-ap' | 'title-chicago' | 'title-apa'): boolean {
  const lower = word.toLowerCase();
  if (style === 'title-ap') {
    return AP_MINOR_WORDS.has(lower);
  }
  if (style === 'title-apa') {
    return APA_MINOR_WORDS.has(lower) && Array.from(lower).length <= 3;
  }
  return CHICAGO_MINOR_WORDS.has(lower);
}

function applyTitlePart(
  part: string,
  style: 'title-ap' | 'title-chicago' | 'title-apa',
  forceCap: boolean,
  acronymMap: Map<string, string> | null,
): string {
  if (acronymMap) {
    const exact = acronymMap.get(part.toLowerCase());
    if (exact !== undefined) {
      return exact;
    }
  }
  if (forceCap) {
    return capitalizeWord(part);
  }
  if (isMinorWord(part, style)) {
    return part.toLowerCase();
  }
  return capitalizeWord(part);
}

function convertTitleSegment(
  segment: string,
  style: 'title-ap' | 'title-chicago' | 'title-apa',
  acronymMap: Map<string, string> | null,
): string {
  interface WordMatch {
    start: number;
    end: number;
    text: string;
    afterReset: boolean;
  }

  const matches: WordMatch[] = [];
  const regex = new RegExp(WORD_TOKEN_REGEX.source, 'gu');
  let m: RegExpExecArray | null = regex.exec(segment);
  while (m !== null) {
    const start = m.index;
    const text = m[0];
    const end = start + text.length;
    const prevSlice = matches.length > 0 ? segment.slice(matches[matches.length - 1].end, start) : '';
    const afterReset = matches.length === 0 || TITLE_RESET_REGEX.test(prevSlice);
    matches.push({ start, end, text, afterReset });
    m = regex.exec(segment);
  }

  if (matches.length === 0) return segment;

  let result = '';
  let cursor = 0;

  for (let i = 0; i < matches.length; i += 1) {
    const entry = matches[i];
    const isLastWord = i === matches.length - 1;
    const isFirstAfterReset = entry.afterReset;
    const isLastBeforeReset =
      !isLastWord && matches[i + 1].afterReset;

    result += segment.slice(cursor, entry.start);

    if (entry.text.includes('-') || entry.text.includes('–')) {
      const subParts = entry.text.split(/([-–])/);
      const wordIndices: number[] = [];
      for (let p = 0; p < subParts.length; p += 1) {
        if (subParts[p] !== '-' && subParts[p] !== '–' && subParts[p].length > 0) {
          wordIndices.push(p);
        }
      }
      const firstIdx = wordIndices[0];
      const lastIdx = wordIndices[wordIndices.length - 1];
      const transformed = subParts
        .map((sub: string, idx: number) => {
          if (sub === '-' || sub === '–' || sub.length === 0) return sub;
          const forceCap =
            idx === firstIdx ||
            (idx === lastIdx && (isLastWord || isLastBeforeReset));
          return applyTitlePart(sub, style, forceCap, acronymMap);
        })
        .join('');
      result += transformed;
    } else {
      const forceCap = isFirstAfterReset || isLastWord || isLastBeforeReset;
      if (INITIALISM_REGEX.test(entry.text)) {
        result += acronymMap?.get(entry.text.toLowerCase()) ?? applyInitialism(entry.text, forceCap);
      } else {
        result += applyTitlePart(entry.text, style, forceCap, acronymMap);
      }
    }

    cursor = entry.end;
  }

  result += segment.slice(cursor);
  return result;
}

function convertSentenceSegment(
  segment: string,
  acronymMap: Map<string, string> | null,
): string {
  const regex = new RegExp(WORD_COUNT_REGEX.source, 'gu');
  let result = '';
  let cursor = 0;
  let expectCap = true;

  let m: RegExpExecArray | null = regex.exec(segment);
  while (m !== null) {
    const start = m.index;
    const text = m[0];
    const end = start + text.length;
    const gap = segment.slice(cursor, start);
    if (SENTENCE_RESET_REGEX.test(gap)) {
      expectCap = true;
    }
    result += gap;

    const exact = acronymMap ? acronymMap.get(text.toLowerCase()) : undefined;
    if (exact !== undefined) {
      result += exact;
    } else if (INITIALISM_REGEX.test(text)) {
      result += applyInitialism(text, expectCap);
    } else if (expectCap) {
      result += capitalizeWord(text);
    } else {
      result += text.toLowerCase();
    }

    expectCap = false;
    cursor = end;
    m = regex.exec(segment);
  }

  result += segment.slice(cursor);
  return result;
}

function convertAlternating(text: string): string {
  let letterIndex = 0;
  let out = '';
  for (const ch of text) {
    if (LETTER_REGEX.test(ch)) {
      out += letterIndex % 2 === 0 ? ch.toLowerCase() : ch.toUpperCase();
      letterIndex += 1;
    } else {
      out += ch;
    }
  }
  return out;
}

function convertInverse(text: string): string {
  let out = '';
  for (const ch of text) {
    if (!LETTER_REGEX.test(ch)) {
      out += ch;
      continue;
    }
    const upper = ch.toUpperCase();
    const lower = ch.toLowerCase();
    out += ch === upper ? lower : upper;
  }
  return out;
}

function convertDeveloperLine(
  text: string,
  mode: 'camel' | 'pascal' | 'snake' | 'screaming-snake' | 'kebab' | 'train' | 'dot' | 'path',
  acronymMap: Map<string, string> | null,
  transliterate: boolean,
): string {
  const protectedWords = acronymMap ? Array.from(acronymMap.values()) : [];
  const words = tokenizeWords(text, transliterate, protectedWords);
  if (words.length === 0) return '';

  if (mode === 'camel') {
    return words
      .map((word: string, idx: number) => {
        const exact = acronymMap?.get(word.toLowerCase());
        if (idx === 0) {
          // The first camelCase word is lowercase, unless its protected spelling already starts lowercase ("iOS").
          return exact !== undefined && /^\p{Ll}/u.test(exact) ? exact : word.toLowerCase();
        }
        if (exact !== undefined) return exact;
        return capitalizeWord(word);
      })
      .join('');
  }

  if (mode === 'pascal') {
    return words
      .map((word: string) => {
        if (acronymMap) {
          const exact = acronymMap.get(word.toLowerCase());
          if (exact !== undefined) return exact;
        }
        return capitalizeWord(word);
      })
      .join('');
  }

  if (mode === 'snake') {
    return words.map((word: string) => word.toLowerCase()).join('_');
  }

  if (mode === 'screaming-snake') {
    return words.map((word: string) => word.toUpperCase()).join('_');
  }

  if (mode === 'kebab') {
    return words.map((word: string) => word.toLowerCase()).join('-');
  }

  if (mode === 'train') {
    return words.map((word: string) => word.toUpperCase()).join('-');
  }

  if (mode === 'dot') {
    return words.map((word: string) => word.toLowerCase()).join('.');
  }

  return words.map((word: string) => word.toLowerCase()).join('/');
}

function transformSingleChunk(
  text: string,
  mode: CaseMode,
  acronymMap: Map<string, string> | null,
  transliterate: boolean,
): string {
  const baseText = transliterate ? transliterateToAscii(text) : text.normalize('NFC');

  switch (mode) {
    case 'title-ap':
    case 'title-chicago':
    case 'title-apa':
      return convertTitleSegment(baseText, mode, acronymMap);
    case 'sentence':
      return convertSentenceSegment(baseText, acronymMap);
    case 'upper':
      return baseText.toUpperCase();
    case 'lower':
      return baseText.toLowerCase();
    case 'alternating':
      return convertAlternating(baseText);
    case 'inverse':
      return convertInverse(baseText);
    case 'camel':
    case 'pascal':
    case 'snake':
    case 'screaming-snake':
    case 'kebab':
    case 'train':
    case 'dot':
    case 'path':
      return convertDeveloperLine(baseText, mode, acronymMap, false);
    default:
      return baseText;
  }
}

function validateOptions(input: string, acronyms: string[]): ConvertError | null {
  if (utf8ByteLength(input) > MAX_INPUT_BYTES) {
    return 'input_too_large';
  }
  if (acronyms.length > MAX_ACRONYM_LIST) {
    return 'too_many_acronyms';
  }
  return null;
}

export function convertCase(input: string, options: ConvertOptions): ConvertResult {
  const error = validateOptions(input, options.acronyms);
  if (error !== null) {
    return { ok: false, error };
  }

  const acronymMap = options.preserveAcronyms ? buildAcronymMap(options.acronyms) : null;

  const output = options.perLine
    ? input
        .split(/(\r\n|\r|\n)/)
        .map((part: string) => {
          if (part === '\r\n' || part === '\r' || part === '\n') return part;
          return transformSingleChunk(part, options.mode, acronymMap, options.transliterate);
        })
        .join('')
    : transformSingleChunk(input, options.mode, acronymMap, options.transliterate);

  return {
    ok: true,
    value: {
      output,
      stats: computeStats(input, output),
    },
  };
}

export function convertAllFormats(
  input: string,
  options: Omit<ConvertOptions, 'mode'>,
): AllFormatsResult {
  const error = validateOptions(input, options.acronyms);
  if (error !== null) {
    return { ok: false, error };
  }

  const acronymMap = options.preserveAcronyms ? buildAcronymMap(options.acronyms) : null;

  const items: AllFormatItem[] = CASE_TRANSFORMS.map((transform: CaseTransformMeta) => {
    const output = options.perLine
      ? input
          .split(/(\r\n|\r|\n)/)
          .map((part: string) => {
            if (part === '\r\n' || part === '\r' || part === '\n') return part;
            return transformSingleChunk(part, transform.id, acronymMap, options.transliterate);
          })
          .join('')
      : transformSingleChunk(input, transform.id, acronymMap, options.transliterate);

    return {
      mode: transform.id,
      group: transform.group,
      output,
    };
  });

  const primary = items[0]?.output ?? '';
  return {
    ok: true,
    items,
    stats: computeStats(input, primary),
  };
}
