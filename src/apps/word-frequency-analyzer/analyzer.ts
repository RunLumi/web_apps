import type { CsvLayout } from '../../lib/i18n/format';

export type NgramSize = 1 | 2 | 3 | 4;
export type StopWordLanguage = 'auto' | 'en' | 'vi' | 'none';
export type DetectedStopWordLanguage = 'en' | 'vi' | 'none';
export type DensityFormula = 'seo' | 'share';
export type SortField = 'count' | 'term';
export type SortDirection = 'asc' | 'desc';

export type AnalyzeErrorCode =
  | 'INPUT_TOO_LONG'
  | 'INVALID_NGRAM_SIZE'
  | 'INVALID_MIN_LENGTH'
  | 'INVALID_MIN_COUNT';

export interface AnalyzeOptions {
  ngramSize?: NgramSize;
  ignoreStopWords?: boolean;
  stopWordLang?: StopWordLanguage;
  customStopWords?: string;
  caseSensitive?: boolean;
  minWordLength?: number;
  minCount?: number;
  search?: string;
  sortBy?: SortField;
  sortDir?: SortDirection;
  topN?: number;
}

export interface FrequencyEntry {
  rank: number;
  term: string;
  count: number;
  /** Ratio: (count * ngramSize) / totalWords (may exceed 1 for overlapping n-grams) */
  seoDensity: number;
  /** Ratio: count / totalNgrams */
  share: number;
}

export interface AnalysisResult {
  totalWords: number;
  uniqueWords: number;
  /** Ratio: uniqueWords / totalWords */
  lexicalDiversity: number;
  ngramSize: NgramSize;
  /** Total n-gram windows in the raw token sequence: max(0, totalWords - n + 1) */
  totalNgrams: number;
  /** Count of unique terms matching filters before topN limit */
  matchedTerms: number;
  /** Count of unique terms passing stop-word/length/minCount filters before search */
  totalUniqueNgrams: number;
  /** Total occurrences across all displayed or matched terms */
  topEntry: FrequencyEntry | null;
  activeStopWordLang: DetectedStopWordLanguage;
  caseSensitive: boolean;
  minWordLength: number;
  minCount: number;
  items: FrequencyEntry[];
  /** Highest count among displayed items for relative bar width */
  maxCount: number;
}

export type AnalyzeResponse =
  | { ok: true; data: AnalysisResult }
  | { ok: false; error: AnalyzeErrorCode };

export const MAX_INPUT_CHARS = 500_000;
export const MAX_MIN_WORD_LENGTH = 50;
export const MAX_MIN_COUNT = 10_000;
export const NGRAM_SIZES: readonly NgramSize[] = [1, 2, 3, 4];
export const TOP_N_OPTIONS: readonly number[] = [25, 50, 100, 0];

export const DEFAULT_SAMPLE_TEXT =
  'Search engine optimization starts with clear, helpful content. Strong content marketing builds trust when readers find practical answers to search queries. To improve search engine visibility, focus on topic depth, readable structure, and natural keyword placement rather than keyword stuffing. Consistent content marketing turns casual visitors into loyal readers, and clear keyword research guides every content strategy.';

// Combining marks (\p{M}) are part of a word. A run may start with a digit ("3rd") but needs a letter.
// "." or "," between two digits stays inside, so "3.5mm" is not counted as "5mm".
const WORD_REGEX = /[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}'’-]|(?<=\p{N})[.,](?=\p{N}))*/gu;
const LETTER_REGEX = /\p{L}/u;
const EDGE_PUNCT_REGEX = /^['’-]+|['’-]+$/gu;
// Not â, ê or ô: French and Portuguese use them too.
const VI_SPECIFIC_REGEX = /[ăđơư\u1EA0-\u1EF9]/iu;
const CUSTOM_SPLIT_REGEX = /[\s,;\n\r]+/u;

export const EN_STOP_WORDS: ReadonlySet<string> = new Set([
  'a',
  'about',
  'above',
  'after',
  'again',
  'against',
  'all',
  'am',
  'an',
  'and',
  'any',
  'are',
  "aren't",
  'as',
  'at',
  'be',
  'because',
  'been',
  'before',
  'being',
  'below',
  'between',
  'both',
  'but',
  'by',
  'can',
  "can't",
  'cannot',
  'could',
  "couldn't",
  'did',
  "didn't",
  'do',
  'does',
  "doesn't",
  'doing',
  "don't",
  'down',
  'during',
  'each',
  'few',
  'for',
  'from',
  'further',
  'had',
  "hadn't",
  'has',
  "hasn't",
  'have',
  "haven't",
  'having',
  'he',
  "he'd",
  "he'll",
  "he's",
  'her',
  'here',
  "here's",
  'hers',
  'herself',
  'him',
  'himself',
  'his',
  'how',
  "how's",
  'i',
  "i'd",
  "i'll",
  "i'm",
  "i've",
  'if',
  'in',
  'into',
  'is',
  "isn't",
  'it',
  "it's",
  'its',
  'itself',
  'just',
  "let's",
  'me',
  'more',
  'most',
  "mustn't",
  'my',
  'myself',
  'no',
  'nor',
  'not',
  'of',
  'off',
  'on',
  'once',
  'only',
  'or',
  'other',
  'ought',
  'our',
  'ours',
  'ourselves',
  'out',
  'over',
  'own',
  'same',
  "shan't",
  'she',
  "she'd",
  "she'll",
  "she's",
  'should',
  "shouldn't",
  'so',
  'some',
  'such',
  'than',
  'that',
  "that's",
  'the',
  'their',
  'theirs',
  'them',
  'themselves',
  'then',
  'there',
  "there's",
  'these',
  'they',
  "they'd",
  "they'll",
  "they're",
  "they've",
  'this',
  'those',
  'through',
  'to',
  'too',
  'under',
  'until',
  'up',
  'very',
  'was',
  "wasn't",
  'we',
  "we'd",
  "we'll",
  "we're",
  "we've",
  'were',
  "weren't",
  'what',
  "what's",
  'when',
  "when's",
  'where',
  "where's",
  'which',
  'while',
  'who',
  "who's",
  'whom',
  'why',
  "why's",
  'will',
  'with',
  "won't",
  'would',
  "wouldn't",
  'you',
  "you'd",
  "you'll",
  "you're",
  "you've",
  'your',
  'yours',
  'yourself',
  'yourselves',
]);

export const VI_STOP_WORDS: ReadonlySet<string> = new Set([
  'và',
  'của',
  'là',
  'có',
  'trong',
  'cho',
  'với',
  'được',
  'các',
  'một',
  'những',
  'không',
  'này',
  'để',
  'khi',
  'như',
  'từ',
  'đã',
  'sẽ',
  'về',
  'cũng',
  'nhưng',
  'hoặc',
  'thì',
  'mà',
  'bởi',
  'nếu',
  'trên',
  'dưới',
  'tại',
  'theo',
  'nên',
  'rất',
  'đến',
  'đây',
  'đó',
  'vào',
  'ra',
  'làm',
  'người',
  'nhiều',
  'còn',
  'hay',
  'vì',
  'lại',
  'sau',
  'trước',
  'đang',
  'mình',
  'bạn',
  'chúng',
  'họ',
  'anh',
  'chị',
  'em',
  'tôi',
  'chỉ',
  'hơn',
  'nhất',
  'qua',
  'nào',
  'đều',
  'thể',
  'rồi',
  'bằng',
  'tuy',
  'vẫn',
  'mỗi',
  'giữa',
  'đồng',
  'sự',
  'việc',
  'nơi',
  'lúc',
  'cách',
  'tự',
  'nữa',
  'ấy',
  'kia',
  'cả',
  'phải',
  'cần',
  'rằng',
  'điều',
  'mới',
]);

function normalizeKey(word: string): string {
  return word.toLowerCase().replaceAll('’', "'");
}

export function tokenizeWords(text: string): string[] {
  if (!text) return [];
  const normalized = text.normalize('NFC');
  const matches = normalized.match(WORD_REGEX);
  if (!matches) return [];
  const tokens: string[] = [];
  for (const raw of matches) {
    const cleaned = raw.replace(EDGE_PUNCT_REGEX, '');
    if (LETTER_REGEX.test(cleaned)) {
      tokens.push(cleaned);
    }
  }
  return tokens;
}

export function parseCustomStopWords(input: string): Set<string> {
  const result = new Set<string>();
  if (!input) return result;
  const parts = input.normalize('NFC').split(CUSTOM_SPLIT_REGEX);
  for (const part of parts) {
    const trimmed = part.replace(EDGE_PUNCT_REGEX, '').trim();
    if (trimmed.length > 0) {
      result.add(normalizeKey(trimmed));
    }
  }
  return result;
}

export function detectStopWordLanguage(tokens: readonly string[]): DetectedStopWordLanguage {
  if (tokens.length === 0) return 'en';
  let enHits = 0;
  let viHits = 0;
  let hasViChars = false;
  for (const token of tokens) {
    const key = normalizeKey(token);
    if (EN_STOP_WORDS.has(key)) enHits += 1;
    if (VI_STOP_WORDS.has(key)) viHits += 1;
    if (!hasViChars && VI_SPECIFIC_REGEX.test(token)) hasViChars = true;
  }
  if (viHits > enHits) return 'vi';
  if (enHits > viHits) return 'en';
  if (hasViChars) return 'vi';
  return 'en';
}

function buildStopWordSet(
  lang: DetectedStopWordLanguage,
  custom: ReadonlySet<string>,
): Set<string> {
  const set = new Set<string>();
  if (lang === 'en') {
    for (const w of EN_STOP_WORDS) set.add(w);
  } else if (lang === 'vi') {
    for (const w of VI_STOP_WORDS) set.add(w);
  }
  for (const w of custom) set.add(w);
  return set;
}

export function analyzeFrequencies(text: string, options: AnalyzeOptions = {}): AnalyzeResponse {
  if (text.length > MAX_INPUT_CHARS) {
    return { ok: false, error: 'INPUT_TOO_LONG' };
  }

  const ngramSize = options.ngramSize ?? 1;
  if (ngramSize !== 1 && ngramSize !== 2 && ngramSize !== 3 && ngramSize !== 4) {
    return { ok: false, error: 'INVALID_NGRAM_SIZE' };
  }

  const minWordLength = options.minWordLength ?? 1;
  if (
    !Number.isInteger(minWordLength) ||
    minWordLength < 1 ||
    minWordLength > MAX_MIN_WORD_LENGTH
  ) {
    return { ok: false, error: 'INVALID_MIN_LENGTH' };
  }

  const minCount = options.minCount ?? 1;
  if (!Number.isInteger(minCount) || minCount < 1 || minCount > MAX_MIN_COUNT) {
    return { ok: false, error: 'INVALID_MIN_COUNT' };
  }

  const caseSensitive = Boolean(options.caseSensitive);
  const ignoreStopWords = options.ignoreStopWords ?? true;
  const requestedStopLang: StopWordLanguage = options.stopWordLang ?? 'auto';
  const sortBy: SortField = options.sortBy ?? 'count';
  const sortDir: SortDirection = options.sortDir ?? (sortBy === 'count' ? 'desc' : 'asc');
  const topN = options.topN ?? 25;
  const searchQuery = (options.search ?? '').normalize('NFC').trim().toLowerCase().replaceAll('’', "'");

  const rawTokens = tokenizeWords(text);
  const totalWords = rawTokens.length;
  // ’ and ' spell the same word, so terms are counted and shown with '.
  const displayTokens = rawTokens.map((t) => (caseSensitive ? t.replaceAll('’', "'") : normalizeKey(t)));
  const lowerKeys = rawTokens.map((t) => normalizeKey(t));

  const uniqueWordSet = new Set<string>(displayTokens);
  const uniqueWords = uniqueWordSet.size;
  const lexicalDiversity = totalWords > 0 ? uniqueWords / totalWords : 0;

  let activeStopWordLang: DetectedStopWordLanguage = 'none';
  if (ignoreStopWords && requestedStopLang !== 'none') {
    activeStopWordLang =
      requestedStopLang === 'auto' ? detectStopWordLanguage(rawTokens) : requestedStopLang;
  }

  const customStopSet = parseCustomStopWords(options.customStopWords ?? '');
  const stopSet = buildStopWordSet(activeStopWordLang, customStopSet);
  const hasStopFilter = stopSet.size > 0;

  const totalNgrams = totalWords >= ngramSize ? totalWords - ngramSize + 1 : 0;
  const counts = new Map<string, number>();

  for (let i = 0; i < totalNgrams; i += 1) {
    const end = i + ngramSize;
    if (ngramSize === 1) {
      const key = lowerKeys[i]!;
      const token = displayTokens[i]!;
      if (hasStopFilter && stopSet.has(key)) continue;
      if (token.length < minWordLength) continue;
      counts.set(token, (counts.get(token) ?? 0) + 1);
      continue;
    }

    if (hasStopFilter) {
      const firstKey = lowerKeys[i]!;
      const lastKey = lowerKeys[end - 1]!;
      if (stopSet.has(firstKey) || stopSet.has(lastKey)) continue;
    }

    let failsMinLength = false;
    if (minWordLength > 1) {
      for (let j = i; j < end; j += 1) {
        const key = lowerKeys[j]!;
        if (hasStopFilter && stopSet.has(key)) continue;
        if (displayTokens[j]!.length < minWordLength) {
          failsMinLength = true;
          break;
        }
      }
    }
    if (failsMinLength) continue;

    const phrase = displayTokens.slice(i, end).join(' ');
    counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
  }

  const ranked: FrequencyEntry[] = [];
  for (const [term, count] of counts.entries()) {
    if (count < minCount) continue;
    ranked.push({
      rank: 0,
      term,
      count,
      seoDensity: totalWords > 0 ? (count * ngramSize) / totalWords : 0,
      share: totalNgrams > 0 ? count / totalNgrams : 0,
    });
  }

  ranked.sort((a, b) => b.count - a.count || a.term.localeCompare(b.term));
  for (let i = 0; i < ranked.length; i += 1) {
    ranked[i]!.rank = i + 1;
  }

  const totalUniqueNgrams = ranked.length;
  const topEntry = ranked[0] ?? null;

  const filtered = searchQuery
    ? ranked.filter((entry) => entry.term.toLowerCase().includes(searchQuery))
    : ranked;

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortBy === 'term') {
      const cmp = a.term.localeCompare(b.term);
      return sortDir === 'asc' ? cmp : -cmp;
    }
    const diff = a.count - b.count;
    if (diff !== 0) {
      return sortDir === 'asc' ? diff : -diff;
    }
    return a.term.localeCompare(b.term);
  });

  const matchedTerms = sorted.length;
  const items = topN > 0 ? sorted.slice(0, topN) : sorted;

  let maxCount = 0;
  for (const item of items) {
    if (item.count > maxCount) maxCount = item.count;
  }

  return {
    ok: true,
    data: {
      totalWords,
      uniqueWords,
      lexicalDiversity,
      ngramSize,
      totalNgrams,
      matchedTerms,
      totalUniqueNgrams,
      topEntry,
      activeStopWordLang,
      caseSensitive,
      minWordLength,
      minCount,
      items,
      maxCount,
    },
  };
}

function escapeCsvCell(value: string, delimiter: CsvLayout['delimiter']): string {
  if (value.includes(delimiter) || /["\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function formatCsv(
  result: AnalysisResult,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const header = ['rank', 'term', 'count', 'seo_density_pct', 'share_pct'].join(layout.delimiter);
  const percent = (ratio: number): string => (ratio * 100).toFixed(2).replace('.', layout.decimal);
  const rows = result.items.map((entry) => {
    const seoPct = percent(entry.seoDensity);
    const sharePct = percent(entry.share);
    return [
      String(entry.rank),
      escapeCsvCell(entry.term, layout.delimiter),
      String(entry.count),
      seoPct,
      sharePct,
    ].join(layout.delimiter);
  });
  return [header, ...rows].join('\n');
}

/** Byte-order mark so spreadsheets read the downloaded file as UTF-8. */
export function csvDownloadText(csv: string): string {
  return '\ufeff' + csv;
}

export function formatJson(result: AnalysisResult): string {
  return JSON.stringify(
    {
      summary: {
        totalWords: result.totalWords,
        uniqueWords: result.uniqueWords,
        lexicalDiversityPct: Number((result.lexicalDiversity * 100).toFixed(2)),
        ngramSize: result.ngramSize,
        totalNgrams: result.totalNgrams,
        totalUniqueNgrams: result.totalUniqueNgrams,
        matchedTerms: result.matchedTerms,
        activeStopWordLang: result.activeStopWordLang,
        caseSensitive: result.caseSensitive,
        minWordLength: result.minWordLength,
        minCount: result.minCount,
      },
      items: result.items.map((entry) => ({
        rank: entry.rank,
        term: entry.term,
        count: entry.count,
        seoDensityPct: Number((entry.seoDensity * 100).toFixed(2)),
        sharePct: Number((entry.share * 100).toFixed(2)),
      })),
    },
    null,
    2,
  );
}
