import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_READING_WPM,
  DEFAULT_SAMPLE_TEXT,
  DEFAULT_SPEAKING_WPM,
  MAX_TEXT_LENGTH,
  MAX_WORDS,
  READING_PRESETS,
  SPEAKING_PRESETS,
  TimingError,
  analyzeText,
  buildPaceComparison,
  calculateTargetBudget,
  calculateTiming,
  countWords,
  estimateSeconds,
  formatClock,
  formatDuration,
  parseTargetMinutes,
} from '../src/apps/reading-time-calculator/timing.ts';

describe('reading-time-calculator timing logic', () => {
  it('ships a clean default sample of exactly 200 words', () => {
    const stats = analyzeText(DEFAULT_SAMPLE_TEXT);
    assert.equal(stats.words, 200);
    assert.equal(stats.paragraphs, 3);
    assert.ok(stats.sentences >= 10);
    assert.ok(stats.characters > stats.charactersNoSpaces);
  });

  it('counts words accurately across English, Vietnamese diacritics, and punctuation', () => {
    assert.equal(countWords(''), 0);
    assert.equal(countWords('   \n\t  '), 0);
    assert.equal(countWords('... — !!! ???'), 0);
    assert.equal(countWords('Hello, world!'), 2);
    assert.equal(countWords("Don't stop—keep going–forward"), 5);
    assert.equal(countWords('well-known long--term strategy'), 4);
    assert.equal(countWords('About 1,500 readers spent 3.5 minutes.'), 6);

    const viNfc = 'Tiếng Việt có dấu rất đẹp và giàu thanh điệu';
    const viNfd = viNfc.normalize('NFD');
    assert.equal(countWords(viNfc), 10);
    assert.equal(countWords(viNfd), 10);
  });

  it('matches the worked example: 1,500 words at 200 WPM reading and 130 WPM speaking', () => {
    const readingEstimate = calculateTiming({
      mode: 'words',
      text: '',
      wordCount: 1500,
      readingWpm: 200,
      speakingWpm: 130,
      targetMinutes: null,
      targetBasis: 'speaking',
    });

    assert.equal(readingEstimate.stats.words, 1500);
    assert.equal(readingEstimate.readingSeconds, 450);
    assert.equal(readingEstimate.readingClock, '7:30');
    assert.equal(formatDuration(readingEstimate.readingSeconds), '7 min 30 sec');

    assert.equal(Math.round(readingEstimate.speakingSeconds), 692);
    assert.equal(readingEstimate.speakingClock, '11:32');
    assert.equal(formatDuration(readingEstimate.speakingSeconds), '11 min 32 sec');

    const avgReadingSeconds = estimateSeconds(1500, 238);
    assert.equal(formatClock(avgReadingSeconds), '6:18');
    assert.equal(formatDuration(avgReadingSeconds), '6 min 18 sec');
  });

  it('formats short, medium, and multi-hour durations cleanly', () => {
    assert.equal(formatClock(0), '0:00');
    assert.equal(formatDuration(0), '0 sec');
    assert.equal(formatClock(45), '0:45');
    assert.equal(formatDuration(45), '45 sec');
    assert.equal(formatClock(300), '5:00');
    assert.equal(formatDuration(300), '5 min');
    assert.equal(formatClock(315), '5:15');
    assert.equal(formatDuration(315), '5 min 15 sec');
    assert.equal(formatClock(3730), '1:02:10');
    assert.equal(formatDuration(3730), '1h 02m 10s');

    assert.equal(
      formatDuration(450, {
        hourCompact: 'g',
        minCompact: 'p',
        secCompact: 's',
        min: 'phút',
        sec: 'giây',
      }),
      '7 phút 30 giây',
    );
  });

  it('handles empty text and zero word count gracefully', () => {
    const emptyText = calculateTiming({
      mode: 'text',
      text: '   \n\n  ',
      wordCount: 0,
      readingWpm: DEFAULT_READING_WPM,
      speakingWpm: DEFAULT_SPEAKING_WPM,
      targetMinutes: null,
      targetBasis: 'speaking',
    });

    assert.equal(emptyText.stats.words, 0);
    assert.equal(emptyText.stats.paragraphs, 0);
    assert.equal(emptyText.stats.sentences, 0);
    assert.equal(emptyText.readingSeconds, 0);
    assert.equal(emptyText.speakingSeconds, 0);
    assert.equal(emptyText.readingClock, '0:00');
    assert.equal(emptyText.speakingClock, '0:00');
  });

  it('calculates target duration word budget deltas for under, over, and exact cases', () => {
    const under = calculateTargetBudget(200, 2, 130, 'speaking');
    assert.equal(under.targetWords, 260);
    assert.equal(under.deltaWords, 60);
    assert.equal(under.status, 'under');
    assert.equal(under.percentOfTarget, 77);

    const over = calculateTargetBudget(1500, 5, 200, 'reading');
    assert.equal(over.targetWords, 1000);
    assert.equal(over.deltaWords, -500);
    assert.equal(over.status, 'over');
    assert.equal(over.percentOfTarget, 150);

    const exact = calculateTargetBudget(650, 5, 130, 'speaking');
    assert.equal(exact.targetWords, 650);
    assert.equal(exact.deltaWords, 0);
    assert.equal(exact.status, 'exact');
    assert.equal(exact.percentOfTarget, 100);
  });

  it('supports custom WPM and builds all preset comparison rows', () => {
    const custom = calculateTiming({
      mode: 'words',
      text: '',
      wordCount: 600,
      readingWpm: 300,
      speakingWpm: 120,
      targetMinutes: 5,
      targetBasis: 'speaking',
    });

    assert.equal(custom.readingClock, '2:00');
    assert.equal(custom.speakingClock, '5:00');
    assert.equal(custom.targetBudget?.status, 'exact');

    const comparison = buildPaceComparison(1500);
    assert.equal(comparison.reading.length, READING_PRESETS.length);
    assert.equal(comparison.speaking.length, SPEAKING_PRESETS.length);

    assert.deepEqual(
      comparison.reading.map((r) => r.wpm),
      [150, 238, 300, 450],
    );
    assert.deepEqual(
      comparison.speaking.map((r) => r.wpm),
      [110, 130, 150, 180],
    );
    assert.equal(comparison.reading[0].clock, '10:00');
    assert.equal(comparison.reading[2].clock, '5:00');
    assert.equal(comparison.speaking[1].clock, '11:32');
    assert.equal(comparison.speaking[2].clock, '10:00');
  });

  it('throws typed TimingError codes on out-of-bounds inputs', () => {
    assert.throws(
      () => analyzeText('a'.repeat(MAX_TEXT_LENGTH + 1)),
      (err: unknown) => err instanceof TimingError && err.code === 'TEXT_TOO_LONG',
    );
    assert.throws(
      () => estimateSeconds(-1, 200),
      (err: unknown) => err instanceof TimingError && err.code === 'INVALID_WORDS',
    );
    assert.throws(
      () => estimateSeconds(MAX_WORDS + 1, 200),
      (err: unknown) => err instanceof TimingError && err.code === 'INVALID_WORDS',
    );
    assert.throws(
      () => estimateSeconds(100, 10),
      (err: unknown) => err instanceof TimingError && err.code === 'INVALID_WPM',
    );
    assert.throws(
      () => estimateSeconds(100, 2000),
      (err: unknown) => err instanceof TimingError && err.code === 'INVALID_WPM',
    );
    assert.throws(
      () => calculateTargetBudget(100, 0, 130, 'speaking'),
      (err: unknown) => err instanceof TimingError && err.code === 'INVALID_TARGET_MINUTES',
    );
    assert.throws(
      () => calculateTargetBudget(100, 2000, 130, 'speaking'),
      (err: unknown) => err instanceof TimingError && err.code === 'INVALID_TARGET_MINUTES',
    );
  });

  it('ends sentences at Japanese and Chinese full stops without a following space', () => {
    assert.equal(analyzeText('今日は晴れです。明日は雨ですか？はい！').sentences, 3);
    assert.equal(analyzeText('「行きます。」と言った').sentences, 2);
    assert.equal(analyzeText('。！？').sentences, 0);
    assert.equal(analyzeText('Version 3.14 is out. Try it.').sentences, 2);
  });

  it('counts an unbroken Japanese run as one word, as the FAQ says', () => {
    assert.equal(countWords('これは日本語の文章です'), 1);
    assert.equal(countWords('これは、日本語です。'), 2);
    assert.equal(analyzeText('これは日本語の文章です').charactersNoSpaces, 11);
  });

  it('never budgets zero words for a very short target, and still rejects zero minutes', () => {
    const tiny = calculateTargetBudget(200, 0.001, 130, 'speaking');
    assert.equal(tiny.targetWords, 1);
    assert.equal(tiny.deltaWords, -199);
    assert.equal(tiny.percentOfTarget, 20000);
    assert.equal(calculateTargetBudget(0, 0.5, 130, 'speaking').targetWords, 65);
    assert.throws(
      () => calculateTargetBudget(200, 0, 130, 'speaking'),
      (err: unknown) => err instanceof TimingError && err.code === 'INVALID_TARGET_MINUTES',
    );
  });

  it('reports a bad optional target on its own and keeps the estimates', () => {
    assert.deepEqual(parseTargetMinutes('  '), { minutes: null, invalid: false });
    assert.deepEqual(parseTargetMinutes('2.5'), { minutes: 2.5, invalid: false });
    assert.deepEqual(parseTargetMinutes('1440'), { minutes: 1440, invalid: false });
    for (const raw of ['0', '-1', '1441', 'abc']) {
      const target = parseTargetMinutes(raw);
      assert.deepEqual(target, { minutes: null, invalid: true }, raw);
      const estimate = calculateTiming({
        mode: 'words',
        text: '',
        wordCount: 1500,
        readingWpm: 238,
        speakingWpm: 130,
        targetMinutes: target.minutes,
        targetBasis: 'speaking',
      });
      assert.equal(estimate.readingClock, '6:18');
      assert.equal(estimate.targetBudget, null);
    }
  });
});
