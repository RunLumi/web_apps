import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCandidatePool,
  buildMultiplicationGrid,
  buildReferenceChartText,
  clampFactor,
  computeMissedFacts,
  computeQuizStats,
  createSeededRng,
  evaluateAttempt,
  factKey,
  generateChoices,
  getCellFlags,
  getFactBreakdown,
  getFactorsOfProduct,
  getFilterFactorOptions,
  getProductHeatLevel,
  getQuizTargetCount,
  isValidTableRange,
  normalizeFocusTables,
  parseUserAnswer,
  pickNextQuestion,
  SPRINT_DURATION_SECONDS,
  type QuizAttempt,
} from '../src/apps/multiplication-table-trainer/timesTable.ts';

describe('multiplication-table-trainer pure logic', () => {
  it('matches the worked example for 6 × 4 and its commutative partner', () => {
    const breakdown = getFactBreakdown(6, 4);
    assert.equal(breakdown.a, 6);
    assert.equal(breakdown.b, 4);
    assert.equal(breakdown.product, 24);
    assert.deepEqual(breakdown.repeatedAddTerms, [4, 4, 4, 4, 4, 4]);
    assert.equal(breakdown.repeatedAddText, '6 × 4 = 4 + 4 + 4 + 4 + 4 + 4 = 24');
    assert.equal(breakdown.isSquare, false);
    assert.equal(breakdown.isEven, true);
    assert.equal(breakdown.commutativeA, 4);
    assert.equal(breakdown.commutativeB, 6);
    assert.deepEqual(breakdown.factorsOfProduct, [1, 2, 3, 4, 6, 8, 12, 24]);

    const flipped = getFactBreakdown(breakdown.commutativeA, breakdown.commutativeB);
    assert.equal(flipped.product, 24);
    assert.equal(flipped.repeatedAddText, '4 × 6 = 6 + 6 + 6 + 6 = 24');
  });

  it('matches the worked quiz example: 8 right and 2 wrong = 80% accuracy', () => {
    const attempts: QuizAttempt[] = [
      { a: 2, b: 3, expected: 6, userAnswer: 6, correct: true, responseMs: 900, timestamp: 1 },
      { a: 3, b: 4, expected: 12, userAnswer: 12, correct: true, responseMs: 1100, timestamp: 2 },
      { a: 7, b: 8, expected: 56, userAnswer: 54, correct: false, responseMs: 2400, timestamp: 3 },
      { a: 4, b: 5, expected: 20, userAnswer: 20, correct: true, responseMs: 800, timestamp: 4 },
      { a: 6, b: 6, expected: 36, userAnswer: 36, correct: true, responseMs: 1000, timestamp: 5 },
      { a: 9, b: 7, expected: 63, userAnswer: 64, correct: false, responseMs: 2500, timestamp: 6 },
      { a: 5, b: 5, expected: 25, userAnswer: 25, correct: true, responseMs: 700, timestamp: 7 },
      { a: 8, b: 3, expected: 24, userAnswer: 24, correct: true, responseMs: 1200, timestamp: 8 },
      { a: 10, b: 4, expected: 40, userAnswer: 40, correct: true, responseMs: 600, timestamp: 9 },
      { a: 12, b: 2, expected: 24, userAnswer: 24, correct: true, responseMs: 800, timestamp: 10 },
    ];

    const stats = computeQuizStats(attempts);
    assert.equal(stats.total, 10);
    assert.equal(stats.correct, 8);
    assert.equal(stats.wrong, 2);
    assert.equal(stats.accuracyFraction, 0.8);
    assert.equal(stats.streak, 4);
    assert.equal(stats.bestStreak, 4);
    assert.equal(stats.avgResponseMs, 1200);
    assert.equal(stats.fastestResponseMs, 600);
    assert.equal(stats.missedFacts.length, 2);
    assert.deepEqual(
      stats.missedFacts.map((m) => m.key),
      ['7x8', '9x7'],
    );
  });

  it('produces deterministic sequences from createSeededRng', () => {
    const rngA = createSeededRng(42);
    const rngB = createSeededRng(42);
    const seqA = Array.from({ length: 10 }, () => rngA());
    const seqB = Array.from({ length: 10 }, () => rngB());
    assert.deepEqual(seqA, seqB);
    for (const v of seqA) {
      assert.ok(v >= 0 && v < 1);
    }
  });

  it('builds multiplication grids accurately for all ranges', () => {
    for (const range of [10, 12, 15, 20] as const) {
      assert.equal(isValidTableRange(range), true);
      const grid = buildMultiplicationGrid(range);
      assert.equal(grid.length, range);
      assert.equal(grid[0].length, range);
      assert.equal(grid[0][0], 1);
      assert.equal(grid[range - 1][range - 1], range * range);
      assert.equal(grid[5][3], 24);
    }
    assert.equal(isValidTableRange(13), false);
    assert.equal(clampFactor(25, 12), 12);
    assert.equal(clampFactor(0, 12), 1);
    assert.equal(clampFactor(Number.NaN, 12), 1);
  });

  it('computes heatmap intensities and cell flags properly', () => {
    assert.ok(getProductHeatLevel(1, 12) < getProductHeatLevel(72, 12));
    assert.equal(getProductHeatLevel(144, 12), 1);

    const selected = getCellFlags(6, 4, 6, 4, 12, 'all', true, null);
    assert.equal(selected.isSelected, true);
    assert.equal(selected.isCommutativePartner, false);
    assert.equal(selected.inSelectedRow, true);
    assert.equal(selected.inSelectedCol, true);
    assert.equal(selected.isDimmed, false);

    const partner = getCellFlags(4, 6, 6, 4, 12, 'all', true, null);
    assert.equal(partner.isSelected, false);
    assert.equal(partner.isCommutativePartner, true);
    assert.equal(partner.inSelectedRow, false);
    assert.equal(partner.inSelectedCol, false);

    const diagonal = getCellFlags(7, 7, 7, 7, 12, 'odd', true, 7);
    assert.equal(diagonal.isSelected, true);
    assert.equal(diagonal.isCommutativePartner, false);
    assert.equal(diagonal.isSquare, true);
    assert.equal(diagonal.matchesParity, true);
    assert.equal(diagonal.matchesFactor, true);
    assert.equal(diagonal.isDimmed, false);

    const dimmed = getCellFlags(2, 3, 6, 4, 12, 'odd', false, null);
    assert.equal(dimmed.matchesParity, false);
    assert.equal(dimmed.isDimmed, true);

    const factorMiss = getCellFlags(5, 5, 6, 4, 12, 'all', false, 6);
    assert.equal(factorMiss.matchesFactor, false);
    assert.equal(factorMiss.isDimmed, true);
  });

  it('handles perfect square breakdowns and factor lists', () => {
    const sq = getFactBreakdown(7, 7);
    assert.equal(sq.product, 49);
    assert.equal(sq.isSquare, true);
    assert.equal(sq.isEven, false);
    assert.deepEqual(sq.factorsOfProduct, [1, 7, 49]);
    assert.deepEqual(getFactorsOfProduct(0), []);
    assert.deepEqual(getFilterFactorOptions(10), [2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('formats reference chart export text for TSV and CSV', () => {
    const tsv = buildReferenceChartText(10, '\t');
    const lines = tsv.split('\n');
    assert.equal(lines.length, 11);
    assert.equal(lines[0], '×\t1\t2\t3\t4\t5\t6\t7\t8\t9\t10');
    assert.equal(lines[10], '10\t10\t20\t30\t40\t50\t60\t70\t80\t90\t100');

    const csv = buildReferenceChartText(10, ',');
    assert.equal(csv.split('\n')[2], '2,2,4,6,8,10,12,14,16,18,20');
  });

  it('normalizes focus tables with deduplication, bounds, and fallback', () => {
    assert.deepEqual(normalizeFocusTables([9, 3, 3, 99, 0, -2, 6], 12), [3, 6, 9]);
    assert.deepEqual(normalizeFocusTables([], 10), [2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.deepEqual(normalizeFocusTables([15, 20], 20), [15, 20]);
  });

  it('validates user answers strictly with bounds', () => {
    assert.deepEqual(parseUserAnswer(' 42 '), { ok: true, value: 42 });
    assert.deepEqual(parseUserAnswer('0'), { ok: true, value: 0 });
    assert.deepEqual(parseUserAnswer('10000'), { ok: true, value: 10000 });
    assert.deepEqual(parseUserAnswer('   '), { ok: false, errorKey: 'errEmptyAnswer' });
    assert.deepEqual(parseUserAnswer('12.5'), { ok: false, errorKey: 'errInvalidAnswer' });
    assert.deepEqual(parseUserAnswer('abc'), { ok: false, errorKey: 'errInvalidAnswer' });
    assert.deepEqual(parseUserAnswer('-5'), { ok: false, errorKey: 'errOutOfBoundsAnswer' });
    assert.deepEqual(parseUserAnswer('10001'), { ok: false, errorKey: 'errOutOfBoundsAnswer' });
  });

  it('generates 4 unique positive multiple-choice options including the answer', () => {
    const rng1 = createSeededRng(12345);
    const rng2 = createSeededRng(12345);
    const choices1 = generateChoices(7, 8, rng1, 4);
    const choices2 = generateChoices(7, 8, rng2, 4);

    assert.deepEqual(choices1, choices2);
    assert.equal(choices1.length, 4);
    assert.equal(new Set(choices1).size, 4);
    assert.ok(choices1.includes(56));
    assert.ok(choices1.every((c) => c > 0));

    // Edge case: small product 1 × 1
    const smallChoices = generateChoices(1, 1, createSeededRng(7), 4);
    assert.equal(smallChoices.length, 4);
    assert.equal(new Set(smallChoices).size, 4);
    assert.ok(smallChoices.includes(1));
    assert.ok(smallChoices.every((c) => c > 0));
  });

  it('picks deterministic quiz questions and supports missed-facts deck mode', () => {
    const rng = createSeededRng(99);
    const q1 = pickNextQuestion([7, 8], 12, rng, { sequence: 1 });
    assert.ok([7, 8].includes(q1.a));
    assert.ok(q1.b >= 1 && q1.b <= 12);
    assert.equal(q1.answer, q1.a * q1.b);
    assert.ok(q1.choices.includes(q1.answer));

    // Avoid immediate repeat when pool > 1
    const q2 = pickNextQuestion([7], 12, createSeededRng(1), {
      previousKey: factKey(q1.a, q1.b),
      sequence: 2,
    });
    assert.notEqual(factKey(q2.a, q2.b), factKey(q1.a, q1.b));

    // Missed-facts review pool overrides regular focus tables
    const missed = [
      { key: '9x8', a: 9, b: 8, answer: 72, missCount: 2, lastUserAnswer: 64 },
      { key: '6x7', a: 6, b: 7, answer: 42, missCount: 1, lastUserAnswer: 48 },
    ];
    const pool = buildCandidatePool([2], 12, missed, true);
    assert.deepEqual(pool, [
      { a: 9, b: 8 },
      { a: 6, b: 7 },
    ]);
    const qMissed = pickNextQuestion([2], 12, createSeededRng(5), {
      missedFacts: missed,
      practiceMissedOnly: true,
      sequence: 3,
    });
    assert.ok(['9x8', '6x7'].includes(factKey(qMissed.a, qMissed.b)));
  });

  it('tracks repeated misses and clears facts once answered correctly', () => {
    const q78 = pickNextQuestion([7], 12, createSeededRng(11), { sequence: 1 });
    const forcedQ = { ...q78, a: 7, b: 8, answer: 56 };
    const forcedQ2 = { ...q78, a: 6, b: 9, answer: 54 };

    const a1 = evaluateAttempt(forcedQ, 54, 1500, 100);
    const a2 = evaluateAttempt(forcedQ, 48, -200, 200); // negative ms clamps to 0
    const a3 = evaluateAttempt(forcedQ2, 50, 900, 300);
    assert.equal(a2.responseMs, 0);

    let deck = computeMissedFacts([a1, a2, a3]);
    assert.equal(deck.length, 2);
    assert.equal(deck[0].key, '7x8');
    assert.equal(deck[0].missCount, 2);
    assert.equal(deck[0].lastUserAnswer, 48);
    assert.equal(deck[1].key, '6x9');
    assert.equal(deck[1].missCount, 1);

    // Master 7×8 with a correct attempt
    const a4 = evaluateAttempt(forcedQ, 56, 700, 400);
    deck = computeMissedFacts([a1, a2, a3, a4]);
    assert.equal(deck.length, 1);
    assert.equal(deck[0].key, '6x9');
  });

  it('handles empty stats and quiz mode target counts cleanly', () => {
    const empty = computeQuizStats([]);
    assert.equal(empty.total, 0);
    assert.equal(empty.accuracyFraction, 0);
    assert.equal(empty.avgResponseMs, 0);
    assert.equal(empty.fastestResponseMs, 0);
    assert.deepEqual(empty.missedFacts, []);

    assert.equal(SPRINT_DURATION_SECONDS, 60);
    assert.equal(getQuizTargetCount('drill', 10), 10);
    assert.equal(getQuizTargetCount('drill', 20), 20);
    assert.equal(getQuizTargetCount('drill', 30), 30);
    assert.equal(getQuizTargetCount('sprint', 10), null);
    assert.equal(getQuizTargetCount('typed', 20), null);
    assert.equal(getQuizTargetCount('choice', 30), null);
  });
});
