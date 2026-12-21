import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildKanaGrid,
  checkTypedAnswer,
  composeHangul,
  computeGroupMastery,
  computeOverallMastery,
  decomposeHangul,
  decomposeHangulWord,
  DEFAULT_MATCHER_SEED,
  DEFAULT_QUIZ_SEED,
  filterEntries,
  formatQuizSummaryText,
  generateMatcherRound,
  generateQuiz,
  getCharUnicode,
  HANGUL_ENTRIES,
  HANGUL_FINAL_COUNT,
  HANGUL_INITIAL_COUNT,
  HANGUL_MEDIAL_COUNT,
  HANGUL_SYLLABLE_BASE,
  HANGUL_SYLLABLE_END,
  HIRAGANA_BASIC_COUNT,
  HIRAGANA_DAKUTEN_COUNT,
  HIRAGANA_ENTRIES,
  HIRAGANA_YOON_COUNT,
  KATAKANA_BASIC_COUNT,
  KATAKANA_DAKUTEN_COUNT,
  KATAKANA_ENTRIES,
  KATAKANA_YOON_COUNT,
  LOOKALIKE_PAIRS,
  recordMasteryAttempt,
} from '../src/apps/kana-hangul-character-trainer/scripts.ts';

describe('Kana & Hangul Character Tables', () => {
  it('contains exact complete Hiragana counts (46 basic, 25 dakuten/handakuten, 33 yoon)', () => {
    assert.equal(HIRAGANA_BASIC_COUNT, 46);
    assert.equal(HIRAGANA_DAKUTEN_COUNT, 25);
    assert.equal(HIRAGANA_YOON_COUNT, 33);
    assert.equal(HIRAGANA_ENTRIES.length, 104);
  });

  it('contains exact complete Katakana counts (46 basic, 25 dakuten/handakuten, 33 yoon)', () => {
    assert.equal(KATAKANA_BASIC_COUNT, 46);
    assert.equal(KATAKANA_DAKUTEN_COUNT, 25);
    assert.equal(KATAKANA_YOON_COUNT, 33);
    assert.equal(KATAKANA_ENTRIES.length, 104);
  });

  it('maintains 1:1 twin parity between Hiragana and Katakana', () => {
    for (let i = 0; i < HIRAGANA_ENTRIES.length; i++) {
      const h = HIRAGANA_ENTRIES[i];
      const k = KATAKANA_ENTRIES[i];
      assert.equal(h.romaji, k.romaji);
      assert.equal(h.twinChar, k.char);
      assert.equal(k.twinChar, h.char);
      assert.equal(h.group, k.group);
      assert.equal(h.subset, k.subset);
    }
  });

  it('tags all 4 required Katakana lookalike warning pairs', () => {
    assert.equal(LOOKALIKE_PAIRS.length, 4);
    const tagged = new Set(
      KATAKANA_ENTRIES.filter((e) => e.lookalikePairId !== null).map((e) => e.char),
    );
    for (const ch of ['シ', 'ツ', 'ソ', 'ン', 'ウ', 'ワ', 'ク', 'タ']) {
      assert.equal(tagged.has(ch), true, `Expected ${ch} to carry lookalike badge`);
    }
  });

  it('contains exact Hangul Jamo subset counts (14 + 5 + 10 + 11 = 40)', () => {
    assert.equal(filterEntries('hangul', 'consonant_basic').length, 14);
    assert.equal(filterEntries('hangul', 'consonant_double').length, 5);
    assert.equal(filterEntries('hangul', 'vowel_basic').length, 10);
    assert.equal(filterEntries('hangul', 'vowel_compound').length, 11);
    assert.equal(HANGUL_ENTRIES.length, 40);
  });

  it('builds structured Kana grids with accurate row counts and null gaps', () => {
    const basicGrid = buildKanaGrid('hiragana', 'basic');
    assert.equal(basicGrid.length, 11);
    const yRow = basicGrid.find((r) => r.group === 'y');
    assert.ok(yRow);
    assert.equal(yRow.cells[0]?.char, 'や');
    assert.equal(yRow.cells[1], null);
    assert.equal(yRow.cells[2]?.char, 'ゆ');
    assert.equal(yRow.cells[3], null);
    assert.equal(yRow.cells[4]?.char, 'よ');

    const dakutenGrid = buildKanaGrid('katakana', 'dakuten');
    assert.equal(dakutenGrid.length, 5);
    const yoonGrid = buildKanaGrid('hiragana', 'yoon');
    assert.equal(yoonGrid.length, 11);
    assert.equal(yoonGrid[0].cells.length, 3);
  });
});

describe('Hangul Unicode Composer & Decomposer', () => {
  it('verifies exact worked example glyphs: 가 (0xAC00), 강 (0xAC15), 한 (0xD55C), 글 (0xAE00), 힣 (0xD7A3)', () => {
    const ga = composeHangul(0, 0, 0);
    assert.equal(ga.ok, true);
    assert.equal(ga.data.char, '가');
    assert.equal(ga.data.codePoint, HANGUL_SYLLABLE_BASE);
    assert.equal(ga.data.hexCodePoint, 'U+AC00');

    const gang = composeHangul(0, 0, 21);
    assert.equal(gang.ok, true);
    assert.equal(gang.data.char, '강');
    assert.equal(gang.data.codePoint, 0xac15);
    assert.equal(gang.data.hexCodePoint, 'U+AC15');
    assert.equal(gang.data.romanization, 'gang');

    const han = composeHangul(18, 0, 4);
    assert.equal(han.ok, true);
    assert.equal(han.data.char, '한');
    assert.equal(han.data.codePoint, 0xd55c);
    assert.equal(han.data.hexCodePoint, 'U+D55C');
    assert.equal(han.data.romanization, 'han');

    const geul = composeHangul(0, 18, 8);
    assert.equal(geul.ok, true);
    assert.equal(geul.data.char, '글');
    assert.equal(geul.data.codePoint, 0xae00);
    assert.equal(geul.data.romanization, 'geul');

    const hih = composeHangul(18, 20, 27);
    assert.equal(hih.ok, true);
    assert.equal(hih.data.char, '힣');
    assert.equal(hih.data.codePoint, HANGUL_SYLLABLE_END);
  });

  it('round-trips compose and decompose across boundary and sampled indices', () => {
    for (let i = 0; i < HANGUL_INITIAL_COUNT; i += 3) {
      for (let m = 0; m < HANGUL_MEDIAL_COUNT; m += 4) {
        for (let f = 0; f < HANGUL_FINAL_COUNT; f += 7) {
          const composed = composeHangul(i, m, f);
          assert.equal(composed.ok, true);
          const decomposed = decomposeHangul(composed.data.char);
          assert.equal(decomposed.ok, true);
          assert.equal(decomposed.data.initialIndex, i);
          assert.equal(decomposed.data.medialIndex, m);
          assert.equal(decomposed.data.finalIndex, f);
          assert.equal(decomposed.data.codePoint, composed.data.codePoint);
        }
      }
    }
  });

  it('rejects out-of-bounds indices and invalid Hangul inputs cleanly', () => {
    assert.deepEqual(composeHangul(-1, 0, 0), { ok: false, error: 'INVALID_INITIAL' });
    assert.deepEqual(composeHangul(19, 0, 0), { ok: false, error: 'INVALID_INITIAL' });
    assert.deepEqual(composeHangul(0, 21, 0), { ok: false, error: 'INVALID_MEDIAL' });
    assert.deepEqual(composeHangul(0, 0, 28), { ok: false, error: 'INVALID_FINAL' });
    assert.deepEqual(composeHangul(0.5, 0, 0), { ok: false, error: 'INVALID_INITIAL' });

    assert.deepEqual(decomposeHangul(''), { ok: false, error: 'EMPTY_INPUT' });
    assert.deepEqual(decomposeHangul('あ'), { ok: false, error: 'NOT_HANGUL_SYLLABLE' });
    assert.deepEqual(decomposeHangul('한글'), { ok: false, error: 'NOT_HANGUL_SYLLABLE' });
  });

  it('decomposes Hangul words and reports skipped non-Hangul chars', () => {
    const res = decomposeHangulWord('한글!');
    assert.equal(res.ok, true);
    assert.equal(res.syllables.length, 2);
    assert.equal(res.syllables[0].char, '한');
    assert.equal(res.syllables[0].hexCodePoint, 'U+D55C');
    assert.equal(res.syllables[1].char, '글');
    assert.equal(res.syllables[1].hexCodePoint, 'U+AE00');
    assert.equal(res.skippedCount, 1);

    const tooLong = decomposeHangulWord('가'.repeat(17));
    assert.deepEqual(tooLong, { ok: false, error: 'TEXT_TOO_LONG' });
  });

  it('formats Unicode hex code points for single and multi-char strings', () => {
    assert.equal(getCharUnicode('あ'), 'U+3042');
    assert.equal(getCharUnicode('きゃ'), 'U+304D U+3083');
    assert.equal(getCharUnicode('강'), 'U+AC15');
  });
});

describe('Seeded Quiz Generator & Answer Checking', () => {
  it('generates deterministic identical quizzes for the same seed', () => {
    const q1 = generateQuiz({
      script: 'hiragana',
      subset: 'basic',
      group: 'all',
      count: 10,
      seed: DEFAULT_QUIZ_SEED,
    });
    const q2 = generateQuiz({
      script: 'hiragana',
      subset: 'basic',
      group: 'all',
      count: 10,
      seed: DEFAULT_QUIZ_SEED,
    });
    assert.equal(q1.ok, true);
    assert.equal(q2.ok, true);
    assert.deepEqual(
      q1.questions.map((q) => q.target.id),
      q2.questions.map((q) => q.target.id),
    );
    assert.deepEqual(
      q1.questions.map((q) => q.options.map((o) => o.id)),
      q2.questions.map((q) => q.options.map((o) => o.id)),
    );
  });

  it('creates 4 unique-romaji choices including the target on every question', () => {
    const quiz = generateQuiz({
      script: 'katakana',
      subset: 'basic',
      group: 'all',
      count: 15,
      seed: 12345,
    });
    assert.equal(quiz.ok, true);
    assert.equal(quiz.questions.length, 15);
    for (const q of quiz.questions) {
      assert.equal(q.options.length, 4);
      const romajiSet = new Set(q.options.map((o) => o.romaji));
      assert.equal(romajiSet.size, 4);
      assert.equal(romajiSet.has(q.correctRomaji), true);
    }
  });

  it('caps question count to available pool size when filtered to a single row', () => {
    const quiz = generateQuiz({
      script: 'hiragana',
      subset: 'basic',
      group: 'k',
      count: 10,
      seed: 77,
    });
    assert.equal(quiz.ok, true);
    assert.equal(quiz.questions.length, 5);
    for (const q of quiz.questions) {
      assert.equal(q.target.group, 'k');
    }
  });

  it('rejects invalid question counts and empty pools', () => {
    assert.deepEqual(
      generateQuiz({ script: 'hiragana', subset: 'basic', group: 'all', count: 0, seed: 1 }),
      { ok: false, error: 'INVALID_COUNT' },
    );
    assert.deepEqual(
      generateQuiz({ script: 'hiragana', subset: 'basic', group: 'all', count: 41, seed: 1 }),
      { ok: false, error: 'INVALID_COUNT' },
    );
    assert.deepEqual(
      generateQuiz({ script: 'hiragana', subset: 'basic', group: 'nonexistent', count: 5, seed: 1 }),
      { ok: false, error: 'EMPTY_POOL' },
    );
  });

  it('accepts primary and alternate romanizations in typed mode', () => {
    const shi = HIRAGANA_ENTRIES.find((e) => e.char === 'し');
    const tsu = HIRAGANA_ENTRIES.find((e) => e.char === 'つ');
    const wo = HIRAGANA_ENTRIES.find((e) => e.char === 'を');
    const g = HANGUL_ENTRIES.find((e) => e.char === 'ㄱ');
    assert.ok(shi && tsu && wo && g);

    assert.equal(checkTypedAnswer(shi, 'shi'), true);
    assert.equal(checkTypedAnswer(shi, ' SI '), true);
    assert.equal(checkTypedAnswer(tsu, 'tu'), true);
    assert.equal(checkTypedAnswer(wo, 'o'), true);
    assert.equal(checkTypedAnswer(g, 'g'), true);
    assert.equal(checkTypedAnswer(g, 'k'), true);
    assert.equal(checkTypedAnswer(g, 'g/k'), true);
    assert.equal(checkTypedAnswer(shi, 'tsu'), false);
    assert.equal(checkTypedAnswer(shi, '   '), false);
  });
});

describe('Kana Twin Matcher & Mastery Tracking', () => {
  it('generates deterministic twin matcher rounds with exact pair bijection', () => {
    const r1 = generateMatcherRound('basic', 6, DEFAULT_MATCHER_SEED);
    const r2 = generateMatcherRound('basic', 6, DEFAULT_MATCHER_SEED);
    assert.deepEqual(r1, r2);
    assert.equal(r1.left.length, 6);
    assert.equal(r1.right.length, 6);
    const leftPairs = new Set(r1.left.map((t) => t.pairId));
    const rightPairs = new Set(r1.right.map((t) => t.pairId));
    assert.deepEqual(leftPairs, rightPairs);
  });

  it('tracks mastery accuracy per row and overall correctly', () => {
    let stats = {};
    stats = recordMasteryAttempt(stats, 'k', true);
    stats = recordMasteryAttempt(stats, 'k', false);
    stats = recordMasteryAttempt(stats, 's', true);

    const overall = computeOverallMastery(stats);
    assert.equal(overall.attempts, 3);
    assert.equal(overall.correct, 2);
    assert.ok(Math.abs(overall.accuracy - 2 / 3) < 1e-9);

    const rows = computeGroupMastery('hiragana', stats);
    const kRow = rows.find((r) => r.groupId === 'k');
    assert.ok(kRow);
    assert.equal(kRow.attempts, 2);
    assert.equal(kRow.accuracy, 0.5);
  });

  it('formats quiz summary text cleanly', () => {
    const text = formatQuizSummaryText(
      {
        heading: 'Summary',
        scriptLabel: 'Script',
        scoreLabel: 'Score',
        accuracyLabel: 'Accuracy',
        streakLabel: 'Best streak',
        weakLabel: 'Review',
        noneLabel: 'None',
      },
      'Hiragana',
      8,
      10,
      5,
      ['し', 'つ'],
    );
    assert.ok(text.includes('Score: 8/10'));
    assert.ok(text.includes('Accuracy: 80%'));
    assert.ok(text.includes('Review: し, つ'));
  });
});
