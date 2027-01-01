import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ANAGRAM_PRESETS,
  BULK_PRESETS,
  checkAnagram,
  checkPalindrome,
  DEFAULT_ANAGRAM_A,
  DEFAULT_ANAGRAM_B,
  DEFAULT_NORMALIZE_OPTIONS,
  DEFAULT_PALINDROME,
  formatGroupsCsv,
  groupAnagrams,
  MAX_BULK_LENGTH,
  MAX_BULK_WORDS,
  MAX_PHRASE_LENGTH,
  normalizeText,
  PALINDROME_PRESETS,
  type NormalizeOptions,
} from '../src/apps/anagram-palindrome-checker/wordplay.ts';

describe('anagram-palindrome-checker: normalizeText', () => {
  it('applies default Unicode normalization options cleanly', () => {
    assert.equal(normalizeText('Dormitory', DEFAULT_NORMALIZE_OPTIONS), 'dormitory');
    assert.equal(normalizeText('Dirty room', DEFAULT_NORMALIZE_OPTIONS), 'dirtyroom');
    assert.equal(normalizeText('Café!', DEFAULT_NORMALIZE_OPTIONS), 'cafe');
    assert.equal(normalizeText('Đi đâu?', DEFAULT_NORMALIZE_OPTIONS), 'didau');
  });

  it('respects individual normalization toggles', () => {
    const strict: NormalizeOptions = {
      ignoreSpaces: false,
      ignorePunctuation: false,
      caseInsensitive: false,
      ignoreDiacritics: false,
    };
    assert.equal(normalizeText('Café!', strict), 'Café!');
    assert.equal(
      normalizeText('A B', { ...strict, ignoreSpaces: true }),
      'AB',
    );
    assert.equal(
      normalizeText('A, B!', { ...strict, ignorePunctuation: true }),
      'A B',
    );
    assert.equal(
      normalizeText('AbC', { ...strict, caseInsensitive: true }),
      'abc',
    );
    assert.equal(
      normalizeText('tiếng Việt', { ...strict, ignoreDiacritics: true }),
      'tieng Viet',
    );
  });
});

describe('anagram-palindrome-checker: checkAnagram', () => {
  it('matches worked example: Dormitory vs Dirty room', () => {
    const res = checkAnagram(DEFAULT_ANAGRAM_A, DEFAULT_ANAGRAM_B, DEFAULT_NORMALIZE_OPTIONS);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.isEmpty, false);
    assert.equal(res.data.isAnagram, true);
    assert.equal(res.data.isSameText, false);
    assert.equal(res.data.normalizedA, 'dormitory');
    assert.equal(res.data.normalizedB, 'dirtyroom');
    assert.equal(res.data.lengthA, 9);
    assert.equal(res.data.lengthB, 9);
    assert.equal(res.data.signatureA, 'dimoorrty');
    assert.equal(res.data.signatureB, 'dimoorrty');
    assert.equal(res.data.uniqueLetters, 7);
    assert.equal(res.data.matchingLetters, 9);
    assert.equal(res.data.totalDiff, 0);
    assert.equal(res.data.matchRatio, 1);
    assert.deepEqual(res.data.missingFromB, [] as { char: string; count: number }[]);
    assert.deepEqual(res.data.extraInB, [] as { char: string; count: number }[]);
  });

  it('computes exact frequency diff for non-anagrams (Hello vs World)', () => {
    const res = checkAnagram('Hello', 'World', DEFAULT_NORMALIZE_OPTIONS);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.isAnagram, false);
    assert.equal(res.data.matchingLetters, 2); // l, o
    assert.equal(res.data.totalDiff, 6); // missing e,h,l (3) + extra d,r,w (3)
    assert.deepEqual(res.data.missingFromB, [
      { char: 'e', count: 1 },
      { char: 'h', count: 1 },
      { char: 'l', count: 1 },
    ]);
    assert.deepEqual(res.data.extraInB, [
      { char: 'd', count: 1 },
      { char: 'r', count: 1 },
      { char: 'w', count: 1 },
    ]);
    assert.equal(res.data.matchRatio, 2 / 5);
  });

  it('toggles Unicode diacritic sensitivity for Café vs Face', () => {
    const folded = checkAnagram('Café', 'Face', DEFAULT_NORMALIZE_OPTIONS);
    if (!folded.ok) assert.fail(folded.error);
    assert.equal(folded.data.isAnagram, true);

    const exactDiacritics = checkAnagram('Café', 'Face', {
      ...DEFAULT_NORMALIZE_OPTIONS,
      ignoreDiacritics: false,
    });
    if (!exactDiacritics.ok) assert.fail(exactDiacritics.error);
    assert.equal(exactDiacritics.data.isAnagram, false);
    assert.deepEqual(exactDiacritics.data.missingFromB, [{ char: 'é', count: 1 }]);
    assert.deepEqual(exactDiacritics.data.extraInB, [{ char: 'e', count: 1 }]);
  });

  it('flags identical normalized text and handles empty input', () => {
    const same = checkAnagram('Listen', 'listen!', DEFAULT_NORMALIZE_OPTIONS);
    if (!same.ok) assert.fail(same.error);
    assert.equal(same.data.isAnagram, true);
    assert.equal(same.data.isSameText, true);

    const empty = checkAnagram('   ', '...', DEFAULT_NORMALIZE_OPTIONS);
    if (!empty.ok) assert.fail(empty.error);
    assert.equal(empty.data.isEmpty, true);
    assert.equal(empty.data.isAnagram, false);
    assert.equal(empty.data.uniqueLetters, 0);
  });

  it('verifies all anagram presets resolve without error', () => {
    for (const preset of ANAGRAM_PRESETS) {
      const res = checkAnagram(preset.phraseA, preset.phraseB);
      if (!res.ok) assert.fail(res.error);
      assert.equal(res.data.isAnagram, preset.id !== 'hello');
    }
  });

  it('rejects inputs longer than MAX_PHRASE_LENGTH', () => {
    const tooLong = 'a'.repeat(MAX_PHRASE_LENGTH + 1);
    const res = checkAnagram(tooLong, 'a');
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error, 'INPUT_TOO_LONG');
    }
  });
});

describe('anagram-palindrome-checker: checkPalindrome', () => {
  it('detects classic palindrome presets accurately', () => {
    const panama = checkPalindrome(DEFAULT_PALINDROME);
    if (!panama.ok) assert.fail(panama.error);
    assert.equal(panama.data.isPalindrome, true);
    assert.equal(panama.data.normalized, 'amanaplanacanalpanama');
    assert.equal(panama.data.length, 21);
    assert.equal(panama.data.matchingPairs, 10);
    assert.equal(panama.data.mismatchPairs, 0);
    assert.equal(panama.data.firstMismatch, null);
    assert.equal(panama.data.suggestions, null);

    const never = checkPalindrome(PALINDROME_PRESETS[1]);
    if (!never.ok) assert.fail(never.error);
    assert.equal(never.data.isPalindrome, true);
    assert.equal(never.data.normalized, 'neveroddoreven');

    const cat = checkPalindrome(PALINDROME_PRESETS[2]);
    if (!cat.ok) assert.fail(cat.error);
    assert.equal(cat.data.isPalindrome, true);
    assert.equal(cat.data.normalized, 'wasitacaroracatisaw');

    const date2020 = checkPalindrome('2020-02-02');
    if (!date2020.ok) assert.fail(date2020.error);
    assert.equal(date2020.data.isPalindrome, true);
    assert.equal(date2020.data.normalized, '20200202');
  });

  it('matches worked example: 2026-02-02 mismatch and suggestions', () => {
    const res = checkPalindrome('2026-02-02');
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.isPalindrome, false);
    assert.equal(res.data.normalized, '20260202');
    assert.equal(res.data.reversed, '20206202');
    assert.equal(res.data.mismatchPairs, 1);
    assert.deepEqual(res.data.firstMismatch, {
      leftIndex: 3,
      rightIndex: 4,
      leftChar: '6',
      rightChar: '0',
    });
    assert.ok(res.data.suggestions !== null);
    assert.equal(res.data.suggestions.mirror, '20266202');
    assert.equal(res.data.suggestions.append, '2026020206202');
    assert.equal(res.data.suggestions.deleted, '2020202');
    assert.equal(res.data.suggestions.deletedCount, 1);
  });

  it('generates shortest append and LPS deletion suggestions for non-palindromes', () => {
    const race = checkPalindrome('race');
    if (!race.ok) assert.fail(race.error);
    assert.ok(race.data.suggestions !== null);
    assert.equal(race.data.suggestions.append, 'racecar');
    assert.equal(race.data.suggestions.mirror, 'raar');

    const radars = checkPalindrome('radars');
    if (!radars.ok) assert.fail(radars.error);
    assert.ok(radars.data.suggestions !== null);
    assert.equal(radars.data.suggestions.deleted, 'radar');
    assert.equal(radars.data.suggestions.deletedCount, 1);
  });

  it('skips expensive LPS DP above 80 characters while keeping mirror/append', () => {
    const longInput = 'a'.repeat(45) + 'b' + 'c' + 'd'.repeat(45);
    const res = checkPalindrome(longInput);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.isPalindrome, false);
    assert.ok(res.data.suggestions !== null);
    assert.equal(res.data.suggestions.deleted, null);
    assert.ok(res.data.suggestions.mirror.length === longInput.length);
  });

  it('detects pangram and isogram bonus flags', () => {
    const pangram = checkPalindrome('The quick brown fox jumps over the lazy dog');
    if (!pangram.ok) assert.fail(pangram.error);
    assert.equal(pangram.data.isPangram, true);
    assert.equal(pangram.data.isIsogram, false);

    const isogram = checkPalindrome('Subdermatoglyphic');
    if (!isogram.ok) assert.fail(isogram.error);
    assert.equal(isogram.data.isIsogram, true);
    assert.equal(isogram.data.isPangram, false);
  });

  it('rejects input exceeding MAX_PHRASE_LENGTH', () => {
    const res = checkPalindrome('x'.repeat(MAX_PHRASE_LENGTH + 1));
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error, 'INPUT_TOO_LONG');
    }
  });
});

describe('anagram-palindrome-checker: groupAnagrams & formatGroupsCsv', () => {
  it('groups classic anagram families accurately', () => {
    const res = groupAnagrams(BULK_PRESETS[0].text);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.totalWords, 12);
    assert.equal(res.data.families.length, 3);
    assert.equal(res.data.singletons.length, 2);
    assert.equal(res.data.groupedWordsCount, 10);
    assert.equal(res.data.largestGroupSize, 4);
    assert.deepEqual(res.data.families[0], {
      signature: 'eilnst',
      count: 4,
      words: ['enlist', 'listen', 'silent', 'tinsel'],
    });
    assert.deepEqual(res.data.families[1], {
      signature: 'aehrt',
      count: 3,
      words: ['earth', 'hater', 'heart'],
    });
    assert.deepEqual(res.data.families[2], {
      signature: 'enost',
      count: 3,
      words: ['notes', 'stone', 'tones'],
    });
  });

  it('handles comma-separated lists, duplicates, and Unicode diacritics', () => {
    const res = groupAnagrams('café, face, cá, ác, cá, music');
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.duplicatesRemoved, 1);
    assert.equal(res.data.totalWords, 5);
    assert.equal(res.data.families.length, 2);
    assert.equal(res.data.singletons.length, 1);
  });

  it('formats CSV for families and optionally includes singletons with escaping', () => {
    const res = groupAnagrams('listen, silent, enlist, solo');
    if (!res.ok) assert.fail(res.error);

    const familiesCsv = formatGroupsCsv(res.data, false);
    assert.equal(
      familiesCsv,
      'group,signature,count,words\n1,eilnst,3,enlist | listen | silent',
    );

    const allCsv = formatGroupsCsv(res.data, true);
    assert.equal(
      allCsv,
      'group,signature,count,words\n1,eilnst,3,enlist | listen | silent\n2,loos,1,solo',
    );
  });

  it('enforces bulk character and word count bounds', () => {
    const tooLong = groupAnagrams('a'.repeat(MAX_BULK_LENGTH + 1));
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) {
      assert.equal(tooLong.error, 'INPUT_TOO_LONG');
    }

    const tooMany = groupAnagrams(
      Array.from({ length: MAX_BULK_WORDS + 1 }, (_, i) => `w${i}`).join('\n'),
    );
    assert.equal(tooMany.ok, false);
    if (!tooMany.ok) {
      assert.equal(tooMany.error, 'TOO_MANY_WORDS');
    }
  });
});

describe('anagram-palindrome-checker: grapheme clusters', () => {
  it('keeps vowel signs on their consonant when reversing', () => {
    const res = checkPalindrome('नवीन');
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.isPalindrome, true);
    assert.equal(res.data.reversed, 'नवीन');
    assert.equal(res.data.length, 3);
  });

  it('keeps combining marks on Latin letters', () => {
    const strict = { ...DEFAULT_NORMALIZE_OPTIONS, ignoreDiacritics: false };
    for (const word of ['e\u0301te\u0301', 'q\u0303aq\u0303']) {
      const res = checkPalindrome(word, strict);
      if (!res.ok) assert.fail(res.error);
      assert.equal(res.data.isPalindrome, true, word);
    }
  });
});

describe('anagram-palindrome-checker: emoji and cluster suggestions', () => {
  const strict = { ...DEFAULT_NORMALIZE_OPTIONS, ignoreDiacritics: false };
  const isPalindrome = (text: string, options = DEFAULT_NORMALIZE_OPTIONS) => {
    const res = checkPalindrome(text, options);
    if (!res.ok) assert.fail(res.error);
    return res.data.isPalindrome;
  };

  it('drops the joiners and variation selectors of ignored emoji', () => {
    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}';
    assert.equal(isPalindrome(`${family}a${family}`), true);
    assert.equal(isPalindrome('a\u2764\uFE0Fa', strict), true);
    // With symbols kept, the emoji is part of the text.
    assert.equal(
      isPalindrome('level \u{1F469}\u200D\u{1F4BB}', {
        ...DEFAULT_NORMALIZE_OPTIONS,
        ignorePunctuation: false,
      }),
      false,
    );
  });

  it('builds suggestions from whole clusters', () => {
    const res = checkPalindrome('aq\u0303', strict);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.suggestions?.mirror, 'aa');
    assert.equal(res.data.suggestions?.append, 'aq\u0303a');
  });
});
