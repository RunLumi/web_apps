import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_OPERATIONS,
  MAX_HISTORY_ITEMS,
  PREVIEW_SAMPLE_PROBLEM,
  applyDifficultyPreset,
  buildStrategyHint,
  checkSubmittedAnswer,
  computeSessionAnalytics,
  computeSpeedRating,
  createDefaultConfig,
  escapeCsvCell,
  evaluateTypedInput,
  exportAttemptsToCsv,
  exportHistoryToCsv,
  formatProblemPrompt,
  generateProblemSet,
  sessionHistoryReducer,
  validateConfig,
  type AttemptRecord,
  type DrillConfig,
  type SessionSummary,
} from '../src/apps/mental-math-speed-drill/drill.ts';

describe('mental-math-speed-drill: deterministic generator & math guarantees', () => {
  it('generates identical problem sequences for the same seed', () => {
    const cfg = { ...createDefaultConfig(), operations: [...ALL_OPERATIONS], seed: 98765 };
    const runA = generateProblemSet(cfg, 40);
    const runB = generateProblemSet(cfg, 40);
    assert.deepEqual(runA, runB);

    const runC = generateProblemSet({ ...cfg, seed: 11111 }, 40);
    assert.notDeepEqual(runA, runC);
  });

  it('guarantees exact integer division with zero remainders across all difficulties', () => {
    const tiers = ['warmup', 'standard', 'sharp', 'quant'] as const;
    for (const tier of tiers) {
      const cfg = {
        ...applyDifficultyPreset(createDefaultConfig(), tier),
        operations: ['div' as const],
        seed: 2026,
      };
      const problems = generateProblemSet(cfg, 120);
      assert.equal(problems.length, 120);
      for (const p of problems) {
        assert.equal(p.op, 'div');
        assert.ok(p.b > 0, `divisor must be > 0, got ${p.b}`);
        assert.equal(p.a % p.b, 0, `${p.a} ÷ ${p.b} must have zero remainder`);
        assert.equal(p.a / p.b, p.answer);
        assert.ok(Number.isInteger(p.answer));
      }
    }
  });

  it('guarantees exact integer answers for percentages across all difficulties', () => {
    const tiers = ['warmup', 'standard', 'sharp', 'quant'] as const;
    for (const tier of tiers) {
      const cfg = {
        ...applyDifficultyPreset(createDefaultConfig(), tier),
        operations: ['pct' as const],
        seed: 4242,
      };
      const problems = generateProblemSet(cfg, 120);
      assert.equal(problems.length, 120);
      for (const p of problems) {
        assert.equal(p.op, 'pct');
        const exact = (p.a * p.b) / 100;
        assert.equal(exact, p.answer);
        assert.ok(Number.isInteger(p.answer), `${p.a}% of ${p.b} must be integer, got ${exact}`);
        assert.ok(p.b <= cfg.pctMaxBase || p.b === 100);
      }
    }
  });

  it('enforces non-negative subtraction when enabled and allows negatives when disabled', () => {
    const nonNegCfg: DrillConfig = {
      ...createDefaultConfig(),
      operations: ['sub'],
      nonNegativeSub: true,
      seed: 777,
    };
    const nonNegProblems = generateProblemSet(nonNegCfg, 100);
    for (const p of nonNegProblems) {
      assert.ok(p.a >= p.b, `expected ${p.a} >= ${p.b}`);
      assert.ok(p.answer >= 0);
    }

    const signedCfg: DrillConfig = {
      ...nonNegCfg,
      nonNegativeSub: false,
      seed: 777,
    };
    const signedProblems = generateProblemSet(signedCfg, 100);
    const hasNegative = signedProblems.some((p) => p.answer < 0);
    assert.ok(hasNegative, 'expected at least one negative subtraction problem when disabled');
  });

  it('generates valid squares and multiplication ranges', () => {
    const cfg: DrillConfig = {
      ...applyDifficultyPreset(createDefaultConfig(), 'quant'),
      operations: ['sq'],
      seed: 555,
    };
    const sqProblems = generateProblemSet(cfg, 60);
    for (const p of sqProblems) {
      assert.equal(p.op, 'sq');
      assert.ok(p.a >= 12 && p.a <= 50);
      assert.equal(p.answer, p.a * p.a);
    }
    assert.equal(formatProblemPrompt(PREVIEW_SAMPLE_PROBLEM, 'of'), '24 × 7');
    assert.equal(PREVIEW_SAMPLE_PROBLEM.answer, 168);
  });
});

describe('mental-math-speed-drill: config validation', () => {
  it('accepts default config and preset configs', () => {
    const def = createDefaultConfig();
    const res = validateConfig(def);
    assert.equal(res.ok, true);
  });

  it('rejects empty operations and out-of-bound parameters', () => {
    const base = createDefaultConfig();

    const noOps = validateConfig({ ...base, operations: [] });
    assert.deepEqual(noOps, { ok: false, errorKey: 'errNoOperations' });

    const badDur = validateConfig({ ...base, durationSeconds: 5 });
    assert.deepEqual(badDur, { ok: false, errorKey: 'errDurationBounds' });

    const badCount = validateConfig({ ...base, questionCount: 101 });
    assert.deepEqual(badCount, { ok: false, errorKey: 'errQuestionCountBounds' });

    const badAddSub = validateConfig({ ...base, addSubRange: { min: 50, max: 10 } });
    assert.deepEqual(badAddSub, { ok: false, errorKey: 'errAddSubRange' });

    const badMulL = validateConfig({ ...base, mulDivLeftRange: { min: 0, max: 10 } });
    assert.deepEqual(badMulL, { ok: false, errorKey: 'errMulDivLeftRange' });

    const badMulR = validateConfig({ ...base, mulDivRightRange: { min: 2, max: 150 } });
    assert.deepEqual(badMulR, { ok: false, errorKey: 'errMulDivRightRange' });

    const badPct = validateConfig({ ...base, pctMaxBase: 10 });
    assert.deepEqual(badPct, { ok: false, errorKey: 'errPctMaxBase' });

    const badSq = validateConfig({ ...base, squareRange: { min: 1, max: 120 } });
    assert.deepEqual(badSq, { ok: false, errorKey: 'errSquareRange' });

    const badSeed = validateConfig({ ...base, seed: -1 });
    assert.deepEqual(badSeed, { ok: false, errorKey: 'errSeedBounds' });
  });
});

describe('mental-math-speed-drill: input checker & hints', () => {
  it('evaluates auto-submit and manual modes accurately', () => {
    assert.equal(evaluateTypedInput('', 168, true), 'empty');
    assert.equal(evaluateTypedInput('-', -5, true), 'incomplete');
    assert.equal(evaluateTypedInput('16a', 168, true), 'invalid');
    assert.equal(evaluateTypedInput('16', 168, true), 'mismatch');
    assert.equal(evaluateTypedInput('168', 168, true), 'auto-correct');
    assert.equal(evaluateTypedInput('168', 168, false), 'match-wait-enter');
    assert.equal(evaluateTypedInput('-12', -12, true), 'auto-correct');
  });

  it('checks explicitly submitted integer answers', () => {
    assert.deepEqual(checkSubmittedAnswer('168', 168), { ok: true, valid: true, parsed: 168 });
    assert.deepEqual(checkSubmittedAnswer('162', 168), { ok: false, valid: true, parsed: 162 });
    assert.deepEqual(checkSubmittedAnswer('abc', 168), { ok: false, valid: false, parsed: null });
    assert.deepEqual(checkSubmittedAnswer('', 168), { ok: false, valid: false, parsed: null });
  });

  it('builds structured mental-math hints with expected numeric parameters', () => {
    const mulHint = buildStrategyHint('mul', 24, 7);
    assert.equal(mulHint.key, 'hintMulSplit');
    assert.equal(mulHint.params.p1, 140);
    assert.equal(mulHint.params.p2, 28);

    const addRound = buildStrategyHint('add', 45, 29);
    assert.equal(addRound.key, 'hintAddRound');
    assert.equal(addRound.params.small, 29);
    assert.equal(addRound.params.rounded, 30);

    const sqHint = buildStrategyHint('sq', 24, 2);
    assert.equal(sqHint.key, 'hintSqIdentity');
    assert.equal(sqHint.params.lo, 20);
    assert.equal(sqHint.params.hi, 28);
    assert.equal(sqHint.params.dSq, 16);
  });
});

describe('mental-math-speed-drill: analytics, worked example & weak-spot queue', () => {
  it('matches the exact worked example in locales (60s, 40Q, 36 correct, streak 14 -> rating 1293)', () => {
    const rating = computeSpeedRating(36, 36 / 40, 14, 'standard', 40);
    assert.equal(rating, 1293);

    const attempts: AttemptRecord[] = [];
    for (let i = 0; i < 40; i++) {
      // First 14 correct, then 4 wrong, then 22 correct => bestStreak = 22 if we aren't careful.
      // Put 12 correct, 1 wrong, 14 correct, 1 wrong, 10 correct, 2 wrong => 36 correct, 4 wrong, bestStreak 14!
      const isWrong = i === 12 || i === 27 || i === 38 || i === 39;
      const op = i % 2 === 0 ? 'add' : 'mul';
      attempts.push({
        problem: {
          id: i + 1,
          op,
          a: op === 'mul' ? 24 : 30 + i,
          b: op === 'mul' ? 7 : 10,
          answer: op === 'mul' ? 168 : 40 + i,
          symbol: op === 'mul' ? '×' : '+',
          hint: buildStrategyHint(op, op === 'mul' ? 24 : 30 + i, op === 'mul' ? 7 : 10),
        },
        submittedRaw: isWrong ? '999' : String(op === 'mul' ? 168 : 40 + i),
        submittedValue: isWrong ? 999 : op === 'mul' ? 168 : 40 + i,
        correct: !isWrong,
        skipped: false,
        elapsedMs: 1500,
      });
    }

    const analytics = computeSessionAnalytics(attempts, 60000, 'standard');
    assert.equal(analytics.totalAnswered, 40);
    assert.equal(analytics.correctCount, 36);
    assert.equal(analytics.wrongCount, 4);
    assert.equal(analytics.accuracy, 0.9);
    assert.equal(analytics.ppm, 36);
    assert.equal(analytics.avgTimeMs, 1500);
    assert.equal(analytics.bestStreak, 14);
    assert.equal(analytics.speedRating, 1293);
    assert.equal(analytics.perOperation.length, 2);
    assert.ok(analytics.weakSpots.length >= 2);
    assert.equal(analytics.reviewQueue[0].correct, false);
  });

  it('handles zero-attempt sessions safely', () => {
    const analytics = computeSessionAnalytics([], 0, 'standard');
    assert.equal(analytics.totalAnswered, 0);
    assert.equal(analytics.accuracy, 0);
    assert.equal(analytics.ppm, 0);
    assert.equal(analytics.speedRating, 1000);
    assert.equal(analytics.perOperation.length, 0);
    assert.equal(analytics.weakSpots.length, 0);
  });
});

describe('mental-math-speed-drill: history reducer & CSV export', () => {
  const sampleSession = (id: number): SessionSummary => ({
    id,
    timestampIso: '2026-12-21 10:00:00',
    mode: 'timed',
    difficulty: 'standard',
    operations: ['add', 'sub', 'mul', 'div'],
    correctCount: 36,
    totalAnswered: 40,
    accuracy: 0.9,
    ppm: 36,
    avgTimeMs: 1500,
    bestStreak: 14,
    speedRating: 1293,
    elapsedTotalMs: 60000,
  });

  it('adds, caps at MAX_HISTORY_ITEMS, removes, and clears history', () => {
    let state: SessionSummary[] = [];
    for (let i = 1; i <= MAX_HISTORY_ITEMS + 5; i++) {
      state = sessionHistoryReducer(state, { type: 'add', session: sampleSession(i) });
    }
    assert.equal(state.length, MAX_HISTORY_ITEMS);
    assert.equal(state[0].id, MAX_HISTORY_ITEMS + 5);

    state = sessionHistoryReducer(state, { type: 'remove', id: state[0].id });
    assert.equal(state.length, MAX_HISTORY_ITEMS - 1);

    state = sessionHistoryReducer(state, { type: 'clear' });
    assert.deepEqual(state, []);
  });

  it('exports formula-safe CSV strings for history and attempts', () => {
    assert.equal(escapeCsvCell('=1+1'), "'=1+1");
    assert.equal(escapeCsvCell('a,"b"'), '"a,""b"""');

    const historyCsv = exportHistoryToCsv([sampleSession(1)]);
    const lines = historyCsv.split('\n');
    assert.equal(lines.length, 2);
    assert.ok(lines[0].startsWith('Session,Timestamp,Mode,Difficulty,Operations'));
    assert.ok(lines[1].includes('1293'));

    const attemptCsv = exportAttemptsToCsv([
      {
        problem: PREVIEW_SAMPLE_PROBLEM,
        submittedRaw: '168',
        submittedValue: 168,
        correct: true,
        skipped: false,
        elapsedMs: 1250,
      },
    ]);
    assert.ok(attemptCsv.includes('24 × 7'));
    assert.ok(attemptCsv.includes('CORRECT'));
    assert.ok(attemptCsv.includes('1.25'));
  });
});
