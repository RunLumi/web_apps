export const MAX_TEXT_LENGTH = 500_000;
export const READING_WPM = 200;
export const SPEAKING_WPM = 130;
export const KEYWORD_LIMIT = 10;

export const DEFAULT_SAMPLE_TEXT =
  'Clear writing saves time and keeps every reader engaged. Good writing balances short sentences with longer ideas, so your message stays easy to scan. Before publishing any post or guide, Dr. Chen checks word count, sentence rhythm, and clarity. Every single word should earn its place.';

export type PlatformId = 'metaTitle' | 'metaDescription' | 'sms' | 'x' | 'linkedin';

export type PlatformLimit = {
  id: PlatformId;
  limit: number;
  used: number;
  remaining: number;
  ratio: number;
  over: boolean;
};

export type KeywordEntry = {
  word: string;
  count: number;
  share: number;
};

export type TextStatsOptions = {
  ignoreStopWords?: boolean;
};

export type TextStats = {
  words: number;
  charsWithSpaces: number;
  charsWithoutSpaces: number;
  bytesUtf8: number;
  sentences: number;
  paragraphs: number;
  linesTotal: number;
  linesNonEmpty: number;
  uniqueWords: number;
  avgWordLength: number;
  avgWordsPerSentence: number;
  longestWord: string;
  readingTimeSec: number;
  speakingTimeSec: number;
  keywords: KeywordEntry[];
  platforms: PlatformLimit[];
};

const PLATFORM_SPECS: ReadonlyArray<{ id: PlatformId; limit: number }> = [
  { id: 'metaTitle', limit: 60 },
  { id: 'metaDescription', limit: 160 },
  { id: 'sms', limit: 160 },
  { id: 'x', limit: 280 },
  { id: 'linkedin', limit: 3000 },
];

const ENGLISH_STOP_WORDS: ReadonlySet<string> = new Set([
  'a',
  'about',
  'all',
  'also',
  'am',
  'an',
  'and',
  'any',
  'are',
  'as',
  'at',
  'be',
  'been',
  'being',
  'but',
  'by',
  'can',
  'could',
  'did',
  'do',
  'does',
  'for',
  'from',
  'get',
  'go',
  'had',
  'has',
  'have',
  'he',
  'her',
  'him',
  'his',
  'i',
  'if',
  'in',
  'into',
  'is',
  'it',
  'its',
  'just',
  'know',
  'like',
  'make',
  'may',
  'me',
  'might',
  'more',
  'most',
  'must',
  'my',
  'no',
  'not',
  'now',
  'of',
  'on',
  'one',
  'only',
  'or',
  'other',
  'our',
  'out',
  'say',
  'shall',
  'she',
  'should',
  'so',
  'some',
  'such',
  'take',
  'than',
  'that',
  'the',
  'their',
  'them',
  'then',
  'there',
  'they',
  'this',
  'time',
  'to',
  'up',
  'very',
  'was',
  'we',
  'were',
  'what',
  'when',
  'which',
  'who',
  'will',
  'with',
  'would',
  'you',
  'your',
]);

const SINGLE_WORD_ABBREVIATIONS: ReadonlySet<string> = new Set([
  'mr',
  'mrs',
  'ms',
  'dr',
  'prof',
  'sr',
  'jr',
  'st',
  'vs',
  'etc',
  'fig',
  'inc',
  'ltd',
  'co',
  'vol',
  'dept',
  'est',
  'approx',
  'min',
  'max',
  'pp',
  'p',
  'jan',
  'feb',
  'mar',
  'apr',
  'jun',
  'jul',
  'aug',
  'sep',
  'sept',
  'oct',
  'nov',
  'dec',
]);

const MULTI_DOT_ABBR_PATTERN = /\b(?:e\.g|i\.e|a\.m|p\.m|u\.s|u\.k)\.(?=\s|$|[),;:])/gi;
const SINGLE_ABBR_PATTERN = /\b([\p{L}]+)\./gu;
// Dots between digits (3.14, 192.168.0.1, 1.2.3). The lookahead leaves the next
// digit unconsumed, so every dot in a run is masked, not every other one.
const NUMERIC_DOT_PATTERN = /(\p{N})\.(?=\p{N})/gu;
// "No." is a number abbreviation only before a figure ("No. 5"). As a sentence
// ending ("Do you agree? No. I disagree.") it must still split.
const NUMBER_NO_PATTERN = /\bno\.(?=\s*\p{N})/giu;
// Combining marks (\p{M}) belong inside words: Devanagari, Bengali, Tamil, Thai and
// Arabic vowel signs and diacritics would otherwise split one word into fragments.
// A token must start with a letter or digit, so a stray mark is not counted as a word.
// Dot-separated initialisms ("e.g.", "i.e.", "U.S.A.", "a.m.") are one word, as in word
// processors. The lookahead keeps "a.Hello" and "end.Next" split into two words.
const WORD_PATTERN =
  /(?:\p{N}+(?:[.,]\p{N}+)+|\p{L}(?:\.\p{L})+\.?(?![\p{L}\p{M}\p{N}])|(?=[\p{L}\p{N}])[\p{L}\p{M}\p{N}]+(?:['’\-][\p{L}\p{M}\p{N}]+)*)/gu;
const HAS_ALNUM_PATTERN = /[\p{L}\p{N}]/u;
const WHITESPACE_ONLY_PATTERN = /^\s+$/u;
// Full-width terminators (。！？) end Chinese and Japanese sentences. Other scripts
// also end sentences with their own marks: Devanagari danda (। ॥), Arabic question
// mark and full stop (؟ ۔), Ethiopic (። ፧), Myanmar (။), Khmer (។ ៕), Armenian (։ ՞).
const SENTENCE_TERMINATOR_PATTERN = /[.!?…。！？।॥؟۔።፧။។៕։՞]+["'”’)\]」』]*/g;
const NO_SPACE_SCRIPT_PATTERN =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

const encoder = new TextEncoder();

const graphemeSegmenter: Intl.Segmenter | null =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

function toGraphemes(text: string): string[] {
  if (!text) return [];
  if (graphemeSegmenter) {
    const out: string[] = [];
    for (const part of graphemeSegmenter.segment(text)) {
      out.push(part.segment);
    }
    return out;
  }
  return Array.from(text);
}

// Latin letters, digits and word punctuation. Each code unit is one grapheme in
// these tokens (after NFC normalisation), so the per-word segmenter call is skipped.
// Other scripts, combining marks, joiners and emoji still use Intl.Segmenter.
const PLAIN_LATIN_WORD_PATTERN =
  /^[A-Za-z0-9'’\-.,\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u1E00-\u1EFF]+$/;

function graphemeLength(token: string): number {
  return PLAIN_LATIN_WORD_PATTERN.test(token) ? token.length : toGraphemes(token).length;
}

export function countCharacters(text: string): {
  charsWithSpaces: number;
  charsWithoutSpaces: number;
} {
  if (!text) return { charsWithSpaces: 0, charsWithoutSpaces: 0 };
  const graphemes = toGraphemes(text);
  let charsWithoutSpaces = 0;
  for (const g of graphemes) {
    if (!WHITESPACE_ONLY_PATTERN.test(g)) {
      charsWithoutSpaces += 1;
    }
  }
  return {
    charsWithSpaces: graphemes.length,
    charsWithoutSpaces,
  };
}

const wordSegmenter: Intl.Segmenter | null =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'word' })
    : null;

/**
 * Chinese, Japanese and Thai write words without spaces, so a run of those
 * characters is split with the dictionary-based word segmenter. Other tokens
 * keep the regex result unchanged, so spaced languages count as before.
 */
function splitUnspacedRun(token: string): string[] {
  if (!wordSegmenter || !NO_SPACE_SCRIPT_PATTERN.test(token)) return [token];
  const words: string[] = [];
  for (const part of wordSegmenter.segment(token)) {
    if (part.isWordLike) words.push(part.segment);
  }
  return words;
}

export function extractWords(text: string): string[] {
  if (!text) return [];
  const normalized = text.normalize('NFC');
  const matches = normalized.match(WORD_PATTERN);
  return matches ? matches.flatMap(splitUnspacedRun) : [];
}

function maskNonSentenceDots(text: string): string {
  return text
    .replace(NUMERIC_DOT_PATTERN, '$1·')
    .replace(NUMBER_NO_PATTERN, (match) => match.replace('.', '·'))
    .replace(MULTI_DOT_ABBR_PATTERN, (match) => match.replaceAll('.', '·'))
    .replace(SINGLE_ABBR_PATTERN, (match, word: string) =>
      SINGLE_WORD_ABBREVIATIONS.has(word.toLowerCase()) ? word : match,
    );
}

export function countSentences(text: string): number {
  if (!text) return 0;
  const normalized = text.replace(/\r\n?/g, '\n');
  const blocks = normalized
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  let total = 0;
  for (const block of blocks) {
    const masked = maskNonSentenceDots(block);
    const parts = masked.split(SENTENCE_TERMINATOR_PATTERN);
    let blockSentences = 0;
    for (const part of parts) {
      if (HAS_ALNUM_PATTERN.test(part)) {
        blockSentences += 1;
      }
    }
    total += blockSentences;
  }
  return total;
}

export function splitDuration(totalSeconds: number): {
  minutes: number;
  seconds: number;
} {
  const safe = Math.max(0, Math.round(totalSeconds));
  return {
    minutes: Math.floor(safe / 60),
    seconds: safe % 60,
  };
}

/**
 * True when the text has more than MAX_TEXT_LENGTH Unicode code points. The limit counts
 * code points rather than UTF-16 code units, so an emoji counts once, as it does in the
 * Characters figure. A code point is never more than two UTF-16 units, so short text is
 * accepted without scanning.
 */
export function exceedsMaxTextLength(text: string): boolean {
  if (text.length <= MAX_TEXT_LENGTH) return false;
  let codePoints = 0;
  for (let i = 0; i < text.length; i += 1) {
    const high = text.charCodeAt(i);
    if (high >= 0xd800 && high <= 0xdbff && i + 1 < text.length) {
      const low = text.charCodeAt(i + 1);
      if (low >= 0xdc00 && low <= 0xdfff) i += 1;
    }
    codePoints += 1;
    if (codePoints > MAX_TEXT_LENGTH) return true;
  }
  return false;
}

export function analyzeText(text: string, options: TextStatsOptions = {}): TextStats {
  if (exceedsMaxTextLength(text)) {
    throw new RangeError('MAX_TEXT_LENGTH_EXCEEDED');
  }

  const ignoreStopWords = options.ignoreStopWords ?? true;
  const normalizedLines = text.replace(/\r\n?/g, '\n');
  const rawLines = text.length === 0 ? [] : normalizedLines.split('\n');
  const linesTotal = rawLines.length;
  let linesNonEmpty = 0;
  for (const line of rawLines) {
    if (line.trim().length > 0) linesNonEmpty += 1;
  }

  const paragraphs =
    text.length === 0
      ? 0
      : normalizedLines
          .split(/\n\s*\n+/)
          .map((block) => block.trim())
          .filter((block) => block.length > 0).length;

  const { charsWithSpaces, charsWithoutSpaces } = countCharacters(text);
  const bytesUtf8 = encoder.encode(text).length;

  const wordTokens = extractWords(text);
  const words = wordTokens.length;
  const sentences = countSentences(text);

  const uniqueSet = new Set<string>();
  const frequencies = new Map<string, number>();
  let totalWordChars = 0;
  let longestWord = '';
  let longestWordLen = 0;

  for (const token of wordTokens) {
    const len = graphemeLength(token);
    totalWordChars += len;
    if (len > longestWordLen) {
      longestWord = token;
      longestWordLen = len;
    }
    const lower = token.toLowerCase();
    uniqueSet.add(lower);
    if (!ignoreStopWords || !ENGLISH_STOP_WORDS.has(lower)) {
      frequencies.set(lower, (frequencies.get(lower) ?? 0) + 1);
    }
  }

  const keywords: KeywordEntry[] = Array.from(frequencies.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, KEYWORD_LIMIT)
    .map(([word, count]) => ({
      word,
      count,
      share: words === 0 ? 0 : count / words,
    }));

  const platforms: PlatformLimit[] = PLATFORM_SPECS.map(({ id, limit }) => ({
    id,
    limit,
    used: charsWithSpaces,
    remaining: limit - charsWithSpaces,
    ratio: limit === 0 ? 0 : charsWithSpaces / limit,
    over: charsWithSpaces > limit,
  }));

  return {
    words,
    charsWithSpaces,
    charsWithoutSpaces,
    bytesUtf8,
    sentences,
    paragraphs,
    linesTotal,
    linesNonEmpty,
    uniqueWords: uniqueSet.size,
    avgWordLength: words === 0 ? 0 : totalWordChars / words,
    avgWordsPerSentence: sentences === 0 ? 0 : words / sentences,
    longestWord,
    readingTimeSec: words === 0 ? 0 : Math.ceil((words / READING_WPM) * 60),
    speakingTimeSec: words === 0 ? 0 : Math.ceil((words / SPEAKING_WPM) * 60),
    keywords,
    platforms,
  };
}
