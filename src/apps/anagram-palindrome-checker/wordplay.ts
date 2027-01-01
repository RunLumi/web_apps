export type NormalizeOptions = {
  ignoreSpaces: boolean;
  ignorePunctuation: boolean;
  caseInsensitive: boolean;
  ignoreDiacritics: boolean;
};

export const DEFAULT_NORMALIZE_OPTIONS: NormalizeOptions = {
  ignoreSpaces: true,
  ignorePunctuation: true,
  caseInsensitive: true,
  ignoreDiacritics: true,
};

export const MAX_PHRASE_LENGTH = 10_000;
export const MAX_BULK_LENGTH = 100_000;
export const MAX_BULK_WORDS = 5_000;

export const DEFAULT_ANAGRAM_A = 'Dormitory';
export const DEFAULT_ANAGRAM_B = 'Dirty room';
export const DEFAULT_PALINDROME = 'A man, a plan, a canal: Panama';
export const DEFAULT_BULK_WORDS = [
  'listen',
  'silent',
  'enlist',
  'tinsel',
  'stone',
  'notes',
  'tones',
  'heart',
  'earth',
  'hater',
  'hello',
  'world',
].join('\n');

export type AnagramPreset = {
  id: string;
  phraseA: string;
  phraseB: string;
};

export const ANAGRAM_PRESETS: readonly AnagramPreset[] = [
  { id: 'dormitory', phraseA: 'Dormitory', phraseB: 'Dirty room' },
  { id: 'astronomer', phraseA: 'Astronomer', phraseB: 'Moon starer' },
  { id: 'eyes', phraseA: 'The eyes', phraseB: 'They see' },
  { id: 'cafe', phraseA: 'Café', phraseB: 'Face' },
  { id: 'hello', phraseA: 'Hello', phraseB: 'World' },
];

export const PALINDROME_PRESETS: readonly string[] = [
  'A man, a plan, a canal: Panama',
  'Never odd or even',
  'Was it a car or a cat I saw?',
  '2026-02-02',
  '2020-02-02',
];

export type BulkPreset = {
  id: string;
  text: string;
};

export const BULK_PRESETS: readonly BulkPreset[] = [
  { id: 'classic', text: DEFAULT_BULK_WORDS },
  {
    id: 'unicode',
    text: 'café, face, cá, ác, triangle, integral, alert, later, alter, rescue, secure, recuse, music',
  },
];

export type WordplayErrorCode = 'INPUT_TOO_LONG' | 'TOO_MANY_WORDS';

export type Result<T> = { ok: true; data: T } | { ok: false; error: WordplayErrorCode };

export type AnagramCharDiff = {
  char: string;
  countA: number;
  countB: number;
  diff: number;
};

export type CharCountItem = {
  char: string;
  count: number;
};

export type AnagramResult = {
  isEmpty: boolean;
  isAnagram: boolean;
  isSameText: boolean;
  normalizedA: string;
  normalizedB: string;
  lengthA: number;
  lengthB: number;
  signatureA: string;
  signatureB: string;
  matchingLetters: number;
  totalDiff: number;
  matchRatio: number;
  uniqueLetters: number;
  diffTable: AnagramCharDiff[];
  missingFromB: CharCountItem[];
  extraInB: CharCountItem[];
};

export type PalindromeMismatch = {
  leftIndex: number;
  rightIndex: number;
  leftChar: string;
  rightChar: string;
};

export type PalindromeSuggestions = {
  mirror: string;
  append: string;
  deleted: string | null;
  deletedCount: number;
};

export type PalindromeResult = {
  isEmpty: boolean;
  isPalindrome: boolean;
  normalized: string;
  reversed: string;
  length: number;
  uniqueLetters: number;
  matchingLetters: number;
  matchingPairs: number;
  totalPairs: number;
  mismatchPairs: number;
  matchRatio: number;
  firstMismatch: PalindromeMismatch | null;
  suggestions: PalindromeSuggestions | null;
  isPangram: boolean;
  isIsogram: boolean;
};

export type AnagramGroup = {
  signature: string;
  count: number;
  words: string[];
};

export type BulkAnagramResult = {
  totalWords: number;
  uniqueNormalized: number;
  duplicatesRemoved: number;
  groupedWordsCount: number;
  largestGroupSize: number;
  groups: AnagramGroup[];
  families: AnagramGroup[];
  singletons: AnagramGroup[];
};

const COMBINING_MARKS_RE = /\p{M}/gu;
// Vowel signs and tone marks of these scripts spell the word; they are not accents.
const LETTER_MARK_RE =
  /[\p{sc=Devanagari}\p{sc=Bengali}\p{sc=Gurmukhi}\p{sc=Gujarati}\p{sc=Oriya}\p{sc=Tamil}\p{sc=Telugu}\p{sc=Kannada}\p{sc=Malayalam}\p{sc=Sinhala}\p{sc=Thai}\p{sc=Lao}\p{sc=Tibetan}\p{sc=Myanmar}\p{sc=Khmer}]/u;
const WHITE_SPACE_RE = /\p{White_Space}/u;
const PUNCT_OR_SYMBOL_RE = /[\p{P}\p{S}]/u;
const ASCII_LETTER_RE = /[a-z]/;

function compareCodePoints(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function foldVietnameseStroke(text: string): string {
  return text.replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

export function normalizeChars(input: string, options: NormalizeOptions): string[] {
  let text = input.normalize('NFC');
  if (options.ignoreDiacritics) {
    text = foldVietnameseStroke(
      text
        .normalize('NFD')
        .replace(COMBINING_MARKS_RE, (mark) => (LETTER_MARK_RE.test(mark) ? mark : '')),
    ).normalize('NFC');
  }
  if (options.caseInsensitive) {
    text = text.toLowerCase();
  }

  const chars: string[] = [];
  const isIgnored = (ch: string) =>
    (options.ignoreSpaces && WHITE_SPACE_RE.test(ch)) ||
    (options.ignorePunctuation && PUNCT_OR_SYMBOL_RE.test(ch));
  for (const cluster of splitGraphemes(text)) {
    // An ignored emoji takes its joiners and variation selectors with it.
    if (isIgnored(String.fromCodePoint(cluster.codePointAt(0)!))) {
      continue;
    }
    for (const ch of cluster) {
      if (!isIgnored(ch)) {
        chars.push(ch);
      }
    }
  }
  return chars;
}

let segmenter: Intl.Segmenter | undefined;

// A vowel sign or combining mark stays with its letter when text is reversed.
export function splitGraphemes(text: string): string[] {
  if (typeof Intl.Segmenter !== 'function') return Array.from(text);
  segmenter ??= new Intl.Segmenter();
  return Array.from(segmenter.segment(text), (part) => part.segment);
}

export function normalizeText(input: string, options: NormalizeOptions): string {
  return normalizeChars(input, options).join('');
}

export function makeSignature(chars: readonly string[]): string {
  return [...chars].sort(compareCodePoints).join('');
}

export function isEnglishPangram(input: string): boolean {
  const folded = input.normalize('NFD').replace(COMBINING_MARKS_RE, '').toLowerCase();
  const seen = new Set<string>();
  for (const ch of folded) {
    if (ASCII_LETTER_RE.test(ch)) {
      seen.add(ch);
      if (seen.size === 26) {
        return true;
      }
    }
  }
  return false;
}

export function isIsogramChars(chars: readonly string[]): boolean {
  if (chars.length <= 1) {
    return false;
  }
  return new Set(chars).size === chars.length;
}

function isCharsPalindrome(chars: readonly string[], start = 0, end = chars.length - 1): boolean {
  let left = start;
  let right = end;
  while (left < right) {
    if (chars[left] !== chars[right]) {
      return false;
    }
    left += 1;
    right -= 1;
  }
  return true;
}

function buildMirrorSuggestion(chars: readonly string[]): string {
  const len = chars.length;
  if (len === 0) return '';
  const half = Math.ceil(len / 2);
  const left = chars.slice(0, half);
  const tail = chars.slice(0, Math.floor(len / 2)).reverse();
  return left.join('') + tail.join('');
}

function buildAppendSuggestion(chars: readonly string[]): string {
  const len = chars.length;
  if (len === 0) return '';
  for (let i = 0; i < len; i += 1) {
    if (isCharsPalindrome(chars, i, len - 1)) {
      const suffix = chars.slice(0, i).reverse().join('');
      return chars.join('') + suffix;
    }
  }
  return chars.join('') + [...chars].reverse().join('');
}

function findSingleDeletionPalindrome(chars: readonly string[]): string | null {
  let left = 0;
  let right = chars.length - 1;
  while (left < right) {
    if (chars[left] !== chars[right]) {
      if (isCharsPalindrome(chars, left + 1, right)) {
        return chars.slice(0, left).join('') + chars.slice(left + 1).join('');
      }
      if (isCharsPalindrome(chars, left, right - 1)) {
        return chars.slice(0, right).join('') + chars.slice(right + 1).join('');
      }
      return null;
    }
    left += 1;
    right -= 1;
  }
  return chars.join('');
}

function findLongestPalindromicSubsequence(chars: readonly string[]): string {
  const n = chars.length;
  if (n === 0) return '';
  const dp: number[][] = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (let i = 0; i < n; i += 1) {
    dp[i][i] = 1;
  }
  for (let len = 2; len <= n; len += 1) {
    for (let i = 0; i <= n - len; i += 1) {
      const j = i + len - 1;
      if (chars[i] === chars[j]) {
        dp[i][j] = (len === 2 ? 0 : dp[i + 1][j - 1]) + 2;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j - 1]);
      }
    }
  }

  const leftHalf: string[] = [];
  let middle = '';
  let i = 0;
  let j = n - 1;
  while (i <= j) {
    if (i === j) {
      middle = chars[i];
      break;
    }
    if (chars[i] === chars[j]) {
      leftHalf.push(chars[i]);
      i += 1;
      j -= 1;
    } else if (dp[i + 1][j] >= dp[i][j - 1]) {
      i += 1;
    } else {
      j -= 1;
    }
  }
  return leftHalf.join('') + middle + [...leftHalf].reverse().join('');
}

function buildPalindromeSuggestions(chars: readonly string[]): PalindromeSuggestions {
  const mirror = buildMirrorSuggestion(chars);
  const append = buildAppendSuggestion(chars);
  const singleDelete = findSingleDeletionPalindrome(chars);
  if (singleDelete !== null) {
    return {
      mirror,
      append,
      deleted: singleDelete,
      deletedCount: chars.length - splitGraphemes(singleDelete).length,
    };
  }
  if (chars.length <= 80) {
    const lps = findLongestPalindromicSubsequence(chars);
    const lpsLen = splitGraphemes(lps).length;
    return {
      mirror,
      append,
      deleted: lps,
      deletedCount: chars.length - lpsLen,
    };
  }
  return {
    mirror,
    append,
    deleted: null,
    deletedCount: 0,
  };
}

export function checkAnagram(
  phraseA: string,
  phraseB: string,
  options: NormalizeOptions = DEFAULT_NORMALIZE_OPTIONS,
): Result<AnagramResult> {
  if (phraseA.length > MAX_PHRASE_LENGTH || phraseB.length > MAX_PHRASE_LENGTH) {
    return { ok: false, error: 'INPUT_TOO_LONG' };
  }

  const charsA = normalizeChars(phraseA, options);
  const charsB = normalizeChars(phraseB, options);
  const normalizedA = charsA.join('');
  const normalizedB = charsB.join('');
  const signatureA = makeSignature(charsA);
  const signatureB = makeSignature(charsB);

  const countsA = new Map<string, number>();
  const countsB = new Map<string, number>();
  for (const ch of charsA) {
    countsA.set(ch, (countsA.get(ch) ?? 0) + 1);
  }
  for (const ch of charsB) {
    countsB.set(ch, (countsB.get(ch) ?? 0) + 1);
  }

  const allChars = Array.from(new Set([...countsA.keys(), ...countsB.keys()])).sort(
    compareCodePoints,
  );
  const diffTable: AnagramCharDiff[] = [];
  const missingFromB: CharCountItem[] = [];
  const extraInB: CharCountItem[] = [];
  let matchingLetters = 0;
  let totalDiff = 0;

  for (const ch of allChars) {
    const countA = countsA.get(ch) ?? 0;
    const countB = countsB.get(ch) ?? 0;
    const diff = countB - countA;
    diffTable.push({ char: ch, countA, countB, diff });
    matchingLetters += Math.min(countA, countB);
    totalDiff += Math.abs(diff);
    if (countA > countB) {
      missingFromB.push({ char: ch, count: countA - countB });
    } else if (countB > countA) {
      extraInB.push({ char: ch, count: countB - countA });
    }
  }

  const maxLen = Math.max(charsA.length, charsB.length);
  const isEmpty = charsA.length === 0 && charsB.length === 0;
  const isAnagram = !isEmpty && charsA.length === charsB.length && signatureA === signatureB;
  const isSameText = !isEmpty && normalizedA === normalizedB;

  return {
    ok: true,
    data: {
      isEmpty,
      isAnagram,
      isSameText,
      normalizedA,
      normalizedB,
      lengthA: charsA.length,
      lengthB: charsB.length,
      signatureA,
      signatureB,
      matchingLetters,
      totalDiff,
      matchRatio: maxLen > 0 ? matchingLetters / maxLen : 0,
      uniqueLetters: allChars.length,
      diffTable,
      missingFromB,
      extraInB,
    },
  };
}

export function checkPalindrome(
  input: string,
  options: NormalizeOptions = DEFAULT_NORMALIZE_OPTIONS,
): Result<PalindromeResult> {
  if (input.length > MAX_PHRASE_LENGTH) {
    return { ok: false, error: 'INPUT_TOO_LONG' };
  }

  const chars = splitGraphemes(normalizeText(input, options));
  const len = chars.length;
  const normalized = chars.join('');
  const reversed = [...chars].reverse().join('');
  const totalPairs = Math.floor(len / 2);

  let matchingPairs = 0;
  let mismatchPairs = 0;
  let firstMismatch: PalindromeMismatch | null = null;

  for (let i = 0; i < totalPairs; i += 1) {
    const rightIndex = len - 1 - i;
    if (chars[i] === chars[rightIndex]) {
      matchingPairs += 1;
    } else {
      mismatchPairs += 1;
      if (firstMismatch === null) {
        firstMismatch = {
          leftIndex: i,
          rightIndex,
          leftChar: chars[i],
          rightChar: chars[rightIndex],
        };
      }
    }
  }

  const isEmpty = len === 0;
  const isPalindrome = !isEmpty && mismatchPairs === 0;
  const matchingLetters = isEmpty ? 0 : matchingPairs * 2 + (len % 2 === 1 ? 1 : 0);
  const uniqueLetters = new Set(chars).size;
  const matchRatio = totalPairs > 0 ? matchingPairs / totalPairs : isEmpty ? 0 : 1;

  return {
    ok: true,
    data: {
      isEmpty,
      isPalindrome,
      normalized,
      reversed,
      length: len,
      uniqueLetters,
      matchingLetters,
      matchingPairs,
      totalPairs,
      mismatchPairs,
      matchRatio,
      firstMismatch,
      suggestions: !isEmpty && !isPalindrome ? buildPalindromeSuggestions(chars) : null,
      isPangram: isEnglishPangram(input),
      isIsogram: isIsogramChars(chars),
    },
  };
}

export function groupAnagrams(
  rawInput: string,
  options: NormalizeOptions = DEFAULT_NORMALIZE_OPTIONS,
): Result<BulkAnagramResult> {
  if (rawInput.length > MAX_BULK_LENGTH) {
    return { ok: false, error: 'INPUT_TOO_LONG' };
  }

  const rawTokens = rawInput
    .split(/[\r\n,]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (rawTokens.length > MAX_BULK_WORDS) {
    return { ok: false, error: 'TOO_MANY_WORDS' };
  }

  const seenExact = new Set<string>();
  const uniqueTokens: string[] = [];
  let duplicatesRemoved = 0;

  for (const token of rawTokens) {
    if (seenExact.has(token)) {
      duplicatesRemoved += 1;
      continue;
    }
    seenExact.add(token);
    uniqueTokens.push(token);
  }

  const buckets = new Map<string, string[]>();
  let totalWords = 0;

  for (const word of uniqueTokens) {
    const chars = normalizeChars(word, options);
    if (chars.length === 0) {
      continue;
    }
    totalWords += 1;
    const signature = makeSignature(chars);
    const list = buckets.get(signature);
    if (list) {
      list.push(word);
    } else {
      buckets.set(signature, [word]);
    }
  }

  const groups: AnagramGroup[] = Array.from(buckets.entries())
    .map(([signature, words]) => ({
      signature,
      count: words.length,
      words: [...words].sort(compareCodePoints),
    }))
    .sort((a, b) => b.count - a.count || compareCodePoints(a.signature, b.signature));

  const families = groups.filter((group) => group.count >= 2);
  const singletons = groups.filter((group) => group.count === 1);
  const groupedWordsCount = families.reduce((sum, group) => sum + group.count, 0);
  const largestGroupSize = groups.length > 0 ? groups[0].count : 0;

  return {
    ok: true,
    data: {
      totalWords,
      uniqueNormalized: groups.length,
      duplicatesRemoved,
      groupedWordsCount,
      largestGroupSize,
      groups,
      families,
      singletons,
    },
  };
}

function csvCell(value: string | number): string {
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function formatGroupsCsv(result: BulkAnagramResult, includeSingletons = false): string {
  const target = includeSingletons ? result.groups : result.families;
  if (target.length === 0) {
    return '';
  }
  const rows: string[] = ['group,signature,count,words'];
  target.forEach((group, index) => {
    rows.push(
      [
        csvCell(index + 1),
        csvCell(group.signature),
        csvCell(group.count),
        csvCell(group.words.join(' | ')),
      ].join(','),
    );
  });
  return rows.join('\n');
}
