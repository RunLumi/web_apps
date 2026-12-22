import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeText,
  countCharacters,
  countSentences,
  DEFAULT_SAMPLE_TEXT,
  exceedsMaxTextLength,
  extractWords,
  MAX_TEXT_LENGTH,
  splitDuration,
} from '../src/apps/word-counter/counter.ts';

test('empty and whitespace-only input return zeroed metrics', () => {
  const empty = analyzeText('');
  assert.equal(empty.words, 0);
  assert.equal(empty.charsWithSpaces, 0);
  assert.equal(empty.charsWithoutSpaces, 0);
  assert.equal(empty.bytesUtf8, 0);
  assert.equal(empty.sentences, 0);
  assert.equal(empty.paragraphs, 0);
  assert.equal(empty.linesTotal, 0);
  assert.equal(empty.linesNonEmpty, 0);
  assert.equal(empty.uniqueWords, 0);
  assert.equal(empty.avgWordLength, 0);
  assert.equal(empty.avgWordsPerSentence, 0);
  assert.equal(empty.longestWord, '');
  assert.equal(empty.readingTimeSec, 0);
  assert.equal(empty.speakingTimeSec, 0);
  assert.equal(empty.keywords.length, 0);
  assert.equal(empty.platforms.length, 5);
  assert.equal(
    empty.platforms.every((p) => p.used === 0 && !p.over),
    true,
  );

  const spaces = analyzeText('   \n\t  ');
  assert.equal(spaces.words, 0);
  assert.equal(spaces.charsWithSpaces, 7);
  assert.equal(spaces.charsWithoutSpaces, 0);
  assert.equal(spaces.sentences, 0);
  assert.equal(spaces.paragraphs, 0);
  assert.equal(spaces.linesTotal, 2);
  assert.equal(spaces.linesNonEmpty, 0);
});

test('counts Unicode, Vietnamese, French, hyphenated, and apostrophe words accurately', () => {
  const vi = extractWords('Tiếng Việt có dấu rất đẹp.');
  assert.deepEqual(vi, ['Tiếng', 'Việt', 'có', 'dấu', 'rất', 'đẹp']);

  const fr = extractWords("L'école est très bien-aimée aujourd’hui.");
  assert.deepEqual(fr, ["L'école", 'est', 'très', 'bien-aimée', 'aujourd’hui']);

  const nfd = analyzeText('e\u0301cole \u00e9cole');
  assert.equal(nfd.words, 2);
  assert.equal(nfd.uniqueWords, 1);
});

test('ignores common abbreviations and decimals when counting sentences', () => {
  assert.equal(countSentences('Dr. Smith paid $3.14.'), 1);
  assert.equal(countSentences('Use e.g. apples, i.e. red fruit.'), 1);
  assert.equal(countSentences('Mr. Lee met Ms. Park at 3.30 p.m. today. Great!'), 2);
  assert.equal(countSentences('Wait... really?! Yes!'), 3);
  assert.equal(countSentences('Hello world'), 1);
  assert.equal(countSentences('...'), 0);

  const sampleStats = analyzeText('Dr. Smith paid $3.14.');
  assert.equal(sampleStats.words, 4);
  assert.equal(sampleStats.sentences, 1);
});

test('distinguishes UTF-8 byte count from grapheme/character count for emojis and diacritics', () => {
  const emoji = analyzeText('Hi 🚀 👨‍👩‍👧‍👦');
  // Graphemes: 'H','i',' ','🚀',' ','👨‍👩‍👧‍👦' = 6
  assert.equal(emoji.charsWithSpaces, 6);
  assert.equal(emoji.charsWithoutSpaces, 4);
  // UTF-8: 'Hi ' (3) + '🚀' (4) + ' ' (1) + '👨‍👩‍👧‍👦' (25) = 33
  assert.equal(emoji.bytesUtf8, 33);

  const vi = analyzeText('Đà Nẵng');
  assert.equal(vi.charsWithSpaces, 7);
  assert.equal(vi.charsWithoutSpaces, 6);
  // Đ (2) + à (2) + ' ' (1) + N (1) + ẵ (3) + n (1) + g (1) = 11 bytes
  assert.equal(vi.bytesUtf8, 11);

  const chars = countCharacters('a\u0301 b');
  assert.equal(chars.charsWithSpaces, 3);
  assert.equal(chars.charsWithoutSpaces, 2);
});

test('counts paragraphs and lines across CRLF and blank lines', () => {
  const text = 'First line\r\nSecond line\r\n\r\nSecond paragraph\n  \n\nThird paragraph';
  const stats = analyzeText(text);
  assert.equal(stats.paragraphs, 3);
  assert.equal(stats.linesTotal, 7);
  assert.equal(stats.linesNonEmpty, 4);
});

test('computes unique words, averages, longest word, and reading/speaking time', () => {
  const twoHundredWords = Array.from({ length: 200 }, () => 'word').join(' ');
  const r = analyzeText(twoHundredWords);
  assert.equal(r.words, 200);
  assert.equal(r.uniqueWords, 1);
  assert.equal(r.avgWordLength, 4);
  assert.equal(r.readingTimeSec, 60);
  assert.equal(r.speakingTimeSec, Math.ceil((200 / 130) * 60));

  const oneThirtyWords = Array.from({ length: 130 }, () => 'a').join(' ');
  assert.equal(analyzeText(oneThirtyWords).speakingTimeSec, 60);

  assert.deepEqual(splitDuration(0), { minutes: 0, seconds: 0 });
  assert.deepEqual(splitDuration(45), { minutes: 0, seconds: 45 });
  assert.deepEqual(splitDuration(60), { minutes: 1, seconds: 0 });
  assert.deepEqual(splitDuration(125), { minutes: 2, seconds: 5 });

  const longCheck = analyzeText('Tiny elephants stroll.');
  assert.equal(longCheck.longestWord, 'elephants');
  assert.equal(longCheck.avgWordsPerSentence, 3);
});

test('keyword density respects stop-word toggle and limits to top 10', () => {
  const text = 'the cat and the dog saw the cat chase the mouse';
  const withoutStops = analyzeText(text, { ignoreStopWords: true });
  assert.equal(withoutStops.keywords[0].word, 'cat');
  assert.equal(withoutStops.keywords[0].count, 2);
  assert.ok(Math.abs(withoutStops.keywords[0].share - 2 / 11) < 1e-9);
  assert.equal(
    withoutStops.keywords.some((k) => k.word === 'the'),
    false,
  );

  const withStops = analyzeText(text, { ignoreStopWords: false });
  assert.equal(withStops.keywords[0].word, 'the');
  assert.equal(withStops.keywords[0].count, 4);
  assert.ok(Math.abs(withStops.keywords[0].share - 4 / 11) < 1e-9);

  const manyDistinct = Array.from({ length: 15 }, (_, i) => `alpha${i}`).join(' ');
  assert.equal(analyzeText(manyDistinct).keywords.length, 10);
});

test('calculates platform character limits and over-limit status', () => {
  const text = 'a'.repeat(165);
  const stats = analyzeText(text);
  const byId = Object.fromEntries(stats.platforms.map((p) => [p.id, p]));

  assert.equal(byId.metaTitle.limit, 60);
  assert.equal(byId.metaTitle.over, true);
  assert.equal(byId.metaTitle.remaining, -105);

  assert.equal(byId.metaDescription.limit, 160);
  assert.equal(byId.metaDescription.over, true);
  assert.equal(byId.metaDescription.remaining, -5);

  assert.equal(byId.sms.limit, 160);
  assert.equal(byId.sms.over, true);

  assert.equal(byId.x.limit, 280);
  assert.equal(byId.x.over, false);
  assert.equal(byId.x.remaining, 115);

  assert.equal(byId.linkedin.limit, 3000);
  assert.equal(byId.linkedin.over, false);
  assert.equal(byId.linkedin.remaining, 2835);
});

test('verifies worked example and default sample text metrics', () => {
  const example = analyzeText('Dr. Smith paid $3.14 for coffee and coffee today. Coffee helps.', {
    ignoreStopWords: true,
  });
  assert.equal(example.words, 11);
  assert.equal(example.uniqueWords, 9);
  assert.equal(example.sentences, 2);
  assert.equal(example.charsWithSpaces, 63);
  assert.equal(example.charsWithoutSpaces, 53);
  assert.equal(example.bytesUtf8, 63);
  assert.equal(example.keywords[0].word, 'coffee');
  assert.equal(example.keywords[0].count, 3);
  assert.equal((example.keywords[0].share * 100).toFixed(1), '27.3');
  const metaTitle = example.platforms.find((p) => p.id === 'metaTitle');
  assert.ok(metaTitle);
  assert.equal(metaTitle.remaining, -3);
  assert.equal(metaTitle.over, true);

  const def = analyzeText(DEFAULT_SAMPLE_TEXT);
  assert.ok(def.words >= 40 && def.words <= 55);
  assert.equal(def.sentences, 4);
  assert.equal(def.paragraphs, 1);
  assert.ok(def.keywords.length > 0);
  assert.ok(def.charsWithSpaces < 300);
});

test('counts unspaced Chinese and Japanese words and full-width sentence ends', () => {
  // Without segmentation a whole unspaced run would count as one word.
  assert.deepEqual(extractWords('字数统计工具很好用。'), ['字数', '统计', '工具', '很好', '用']);
  assert.deepEqual(extractWords('東京は晴れです。'), ['東京', 'は', '晴れ', 'です']);
  assert.equal(countSentences('这是第一句。这是第二句！你好吗？'), 3);

  const zh = analyzeText('字数统计工具很好用。这是第一句。这是第二句！你好吗？');
  assert.equal(zh.words, 15);
  assert.equal(zh.sentences, 4);
  assert.equal(zh.readingTimeSec, Math.ceil((15 / 200) * 60));

  // Spaced Korean still counts whitespace-separated words.
  assert.equal(analyzeText('안녕하세요 세계 글자 수 세기입니다.').words, 5);
});

test('dotted numbers and "No." do not split sentences, but "No." still ends one', () => {
  // Dots between digits are not sentence ends: IP addresses, versions and section numbers.
  assert.equal(countSentences('Server at 192.168.0.1 is down. Restart it.'), 2);
  assert.equal(countSentences('Version 1.2.3 is out. Upgrade now.'), 2);
  assert.equal(countSentences('Section 2.1.3 covers this. See 4.5 too.'), 2);
  // "No." is a number abbreviation only before a figure.
  assert.equal(countSentences('Do you agree? No. I disagree.'), 3);
  assert.equal(countSentences('See No. 5 for details.'), 1);
  assert.equal(countSentences('No. 5 wins. No. 6 loses.'), 2);
});

test('other scripts end sentences with their own marks', () => {
  // Devanagari danda (।) and Arabic question mark (؟).
  assert.equal(countSentences('यह एक वाक्य है। यह दूसरा है।'), 2);
  assert.equal(countSentences('ما اسمك؟ أنا أحمد.'), 2);
});

test('keeps vowel signs and combining marks inside words for Indic, Thai and Arabic text', () => {
  assert.deepEqual(extractWords('नमस्ते दुनिया'), ['नमस्ते', 'दुनिया']);
  assert.deepEqual(extractWords('வணக்கம் உலகம்'), ['வணக்கம்', 'உலகம்']);
  assert.equal(analyzeText('আমি বাংলায় কথা বলি।').words, 4);
  // A stray combining mark with no letter before it is not a word.
  assert.equal(analyzeText('\u0301 hello').words, 1);
});

test('measures word length in grapheme clusters on the Latin fast path and the segmenter path', () => {
  // Precomposed Latin letters: one grapheme per code point.
  assert.equal(analyzeText('café naïve').avgWordLength, 4.5);
  assert.equal(analyzeText('Đà Nẵng').longestWord, 'Nẵng');
  // Decomposed Hangul jamo form one syllable after NFC normalisation.
  assert.equal(analyzeText('\u1100\u1161\u11A8').avgWordLength, 1);
});

test('throws RangeError when text exceeds MAX_TEXT_LENGTH', () => {
  const oversized = 'x'.repeat(MAX_TEXT_LENGTH + 1);
  assert.throws(() => analyzeText(oversized), RangeError);
});

test('the length limit counts code points, so 300,000 emoji (600,000 UTF-16 units) are accepted', () => {
  // Each emoji is one code point and one character, but two UTF-16 code units.
  const emoji = '\u{1F600}'.repeat(300_000);
  assert.equal(exceedsMaxTextLength(emoji), false);
  assert.equal(analyzeText(emoji).charsWithSpaces, 300_000);
  // The boundary is exact: MAX_TEXT_LENGTH code points pass, one more fails.
  assert.equal(exceedsMaxTextLength('\u{1F600}'.repeat(MAX_TEXT_LENGTH)), false);
  assert.equal(exceedsMaxTextLength('\u{1F600}'.repeat(MAX_TEXT_LENGTH + 1)), true);
  assert.throws(() => analyzeText('\u{1F600}'.repeat(MAX_TEXT_LENGTH + 1)), RangeError);
});

test('dot-separated initialisms such as e.g., U.S.A. and a.m. count as one word', () => {
  assert.deepEqual(extractWords('Visit e.g. the U.S.A. and a.m. news.'), [
    'Visit',
    'e.g.',
    'the',
    'U.S.A.',
    'and',
    'a.m.',
    'news',
  ]);
  assert.equal(analyzeText('Visit e.g. the U.S.A. today.').words, 5);
});

test('a dot between two words still splits them, and versions and decimals stay whole', () => {
  assert.deepEqual(extractWords('a.Hello end.Next'), ['a', 'Hello', 'end', 'Next']);
  assert.deepEqual(extractWords('Version 2.0 and 3.14'), ['Version', '2.0', 'and', '3.14']);
});
