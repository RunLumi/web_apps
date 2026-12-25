import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import {
  buildFinalNeededFormula,
  buildFinalNeededSummary,
  buildWeightedSummary,
  calculateFinalNeeded,
  calculateWeightedGrade,
  carryToFinal,
  DEFAULT_CUSTOM_REMAINING_SCORE,
  DEFAULT_FINAL_NEEDED,
  DEFAULT_WEIGHTED_ROWS,
  MAX_ROWS,
  roundTo,
} from '../src/apps/final-grade-calculator/grade.ts';

test('worked example: 86% current, 90% target, 30% final -> 99.33% achievable', () => {
  const res = calculateFinalNeeded(DEFAULT_FINAL_NEEDED);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(roundTo(res.value.currentWeight, 2), 70);
  assert.equal(roundTo(res.value.currentContribution, 2), 60.2);
  assert.equal(roundTo(res.value.requiredFinal, 2), 99.33);
  assert.equal(res.value.status, 'achievable');
  assert.equal(res.value.extraCreditNeeded, 0);
  assert.equal(roundTo(res.value.minPossibleGrade, 2), 60.2);
  assert.equal(roundTo(res.value.maxPossibleGrade, 2), 90.2);
  assert.equal(buildFinalNeededFormula(res.value), '(90 - 86 × 0.7) ÷ 0.3 = 99.33%');
});

test('extra credit needed (> 100%): 84% current, 90% target, 30% final -> 104.00%', () => {
  const res = calculateFinalNeeded({ currentGrade: 84, targetGrade: 90, finalWeight: 30 });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(roundTo(res.value.requiredFinal, 2), 104);
  assert.equal(res.value.status, 'extra-credit');
  assert.equal(roundTo(res.value.extraCreditNeeded, 2), 4);
  assert.equal(roundTo(res.value.maxPossibleGrade, 2), 88.8);
});

test('guaranteed target (<= 0%): 92% current, 60% target, 25% final -> -36.00%', () => {
  const res = calculateFinalNeeded({ currentGrade: 92, targetGrade: 60, finalWeight: 25 });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(roundTo(res.value.currentContribution, 2), 69);
  assert.equal(roundTo(res.value.requiredFinal, 2), -36);
  assert.equal(res.value.status, 'guaranteed');
  assert.equal(res.value.extraCreditNeeded, 0);
});

test('exact boundary: required final of 0% is guaranteed, 100% is achievable', () => {
  const zeroCase = calculateFinalNeeded({ currentGrade: 100, targetGrade: 70, finalWeight: 30 });
  assert.equal(zeroCase.ok, true);
  if (zeroCase.ok) {
    assert.equal(roundTo(zeroCase.value.requiredFinal, 2), 0);
    assert.equal(zeroCase.value.status, 'guaranteed');
  }

  const hundredCase = calculateFinalNeeded({ currentGrade: 80, targetGrade: 86, finalWeight: 30 });
  assert.equal(hundredCase.ok, true);
  if (hundredCase.ok) {
    assert.equal(roundTo(hundredCase.value.requiredFinal, 2), 100);
    assert.equal(hundredCase.value.status, 'achievable');
    assert.equal(hundredCase.value.extraCreditNeeded, 0);
  }
});

test('100% final exam weight ignores current grade completely', () => {
  const res = calculateFinalNeeded({ currentGrade: 45, targetGrade: 88, finalWeight: 100 });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.value.currentWeight, 0);
  assert.equal(res.value.currentContribution, 0);
  assert.equal(roundTo(res.value.requiredFinal, 2), 88);
  assert.equal(res.value.minPossibleGrade, 0);
  assert.equal(res.value.maxPossibleGrade, 100);
  assert.equal(res.value.status, 'achievable');
});

test('target grade matrix includes A, A-, B+, B, B-, C, and Pass with accurate values', () => {
  const res = calculateFinalNeeded(DEFAULT_FINAL_NEEDED);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.value.matrix.length, 7);
  const byKey = new Map(res.value.matrix.map((row) => [row.key, row]));

  assert.equal(byKey.get('a')?.targetGrade, 93);
  assert.equal(roundTo(byKey.get('a')?.requiredFinal ?? 0, 2), 109.33);
  assert.equal(byKey.get('a')?.status, 'extra-credit');

  assert.equal(byKey.get('a-minus')?.targetGrade, 90);
  assert.equal(roundTo(byKey.get('a-minus')?.requiredFinal ?? 0, 2), 99.33);
  assert.equal(byKey.get('a-minus')?.status, 'achievable');

  assert.equal(byKey.get('b-plus')?.targetGrade, 87);
  assert.equal(roundTo(byKey.get('b-plus')?.requiredFinal ?? 0, 2), 89.33);

  assert.equal(byKey.get('b')?.targetGrade, 83);
  assert.equal(roundTo(byKey.get('b')?.requiredFinal ?? 0, 2), 76);

  assert.equal(byKey.get('b-minus')?.targetGrade, 80);
  assert.equal(roundTo(byKey.get('b-minus')?.requiredFinal ?? 0, 2), 66);

  assert.equal(byKey.get('c')?.targetGrade, 70);
  assert.equal(roundTo(byKey.get('c')?.requiredFinal ?? 0, 2), 32.67);

  assert.equal(byKey.get('pass')?.targetGrade, 60);
  assert.equal(byKey.get('pass')?.letter, null);
  assert.equal(roundTo(byKey.get('pass')?.requiredFinal ?? 0, 2), -0.67);
  assert.equal(byKey.get('pass')?.status, 'guaranteed');
});

test('final-needed validation rejects invalid bounds', () => {
  const zeroWeight = calculateFinalNeeded({ currentGrade: 85, targetGrade: 90, finalWeight: 0 });
  assert.equal(zeroWeight.ok, false);
  if (!zeroWeight.ok) assert.equal(zeroWeight.error, 'finalWeightOutOfRange');

  const overWeight = calculateFinalNeeded({ currentGrade: 85, targetGrade: 90, finalWeight: 101 });
  assert.equal(overWeight.ok, false);
  if (!overWeight.ok) assert.equal(overWeight.error, 'finalWeightOutOfRange');

  const negWeight = calculateFinalNeeded({ currentGrade: 85, targetGrade: 90, finalWeight: -10 });
  assert.equal(negWeight.ok, false);
  if (!negWeight.ok) assert.equal(negWeight.error, 'finalWeightOutOfRange');

  const nanWeight = calculateFinalNeeded({
    currentGrade: 85,
    targetGrade: 90,
    finalWeight: Number.NaN,
  });
  assert.equal(nanWeight.ok, false);
  if (!nanWeight.ok) assert.equal(nanWeight.error, 'invalidFinalWeight');

  const badCurrent = calculateFinalNeeded({ currentGrade: -1, targetGrade: 90, finalWeight: 30 });
  assert.equal(badCurrent.ok, false);
  if (!badCurrent.ok) assert.equal(badCurrent.error, 'invalidCurrentGrade');

  const badTarget = calculateFinalNeeded({ currentGrade: 85, targetGrade: 1200, finalWeight: 30 });
  assert.equal(badTarget.ok, false);
  if (!badTarget.ok) assert.equal(badTarget.error, 'invalidTargetGrade');
});

test('weighted rows sum < 100% computes exact running average and projections', () => {
  const res = calculateWeightedGrade({
    rows: DEFAULT_WEIGHTED_ROWS,
    customRemainingScore: DEFAULT_CUSTOM_REMAINING_SCORE,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(roundTo(res.value.totalWeight, 2), 70);
  assert.equal(roundTo(res.value.remainingWeight, 2), 30);
  assert.equal(res.value.weightStatus, 'under');
  assert.equal(roundTo(res.value.weightedPoints, 2), 60.2);
  assert.equal(roundTo(res.value.currentAverage, 2), 86);
  assert.equal(roundTo(res.value.projectedIfZero ?? -1, 2), 60.2);
  assert.equal(roundTo(res.value.projectedIfHundred ?? -1, 2), 90.2);
  assert.equal(roundTo(res.value.projectedIfCustom ?? -1, 2), 85.7);
});

test('weighted rows sum = 100% marks exact and hides projections', () => {
  const res = calculateWeightedGrade({
    rows: [
      { id: '1', name: 'Midterm', score: 80, weight: 40 },
      { id: '2', name: 'Final', score: 95, weight: 60 },
    ],
    customRemainingScore: 90,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.value.weightStatus, 'exact');
  assert.equal(roundTo(res.value.totalWeight, 2), 100);
  assert.equal(roundTo(res.value.remainingWeight, 2), 0);
  assert.equal(roundTo(res.value.currentAverage, 2), 89);
  assert.equal(res.value.projectedIfZero, null);
  assert.equal(res.value.projectedIfHundred, null);
  assert.equal(res.value.projectedIfCustom, null);
});

test('weighted rows sum > 100% flags over status and normalizes average', () => {
  const res = calculateWeightedGrade({
    rows: [
      { id: '1', name: 'Exam 1', score: 80, weight: 60 },
      { id: '2', name: 'Exam 2', score: 100, weight: 60 },
    ],
    customRemainingScore: 90,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.value.weightStatus, 'over');
  assert.equal(roundTo(res.value.totalWeight, 2), 120);
  assert.equal(roundTo(res.value.remainingWeight, 2), -20);
  assert.equal(roundTo(res.value.weightedPoints, 2), 108);
  assert.equal(roundTo(res.value.currentAverage, 2), 90);
  assert.equal(res.value.projectedIfZero, null);
});

test('weighted validation rejects empty rows, too many rows, zero weight, and invalid values', () => {
  const empty = calculateWeightedGrade({ rows: [], customRemainingScore: 80 });
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'noRows');

  const tooMany = calculateWeightedGrade({
    rows: Array.from({ length: MAX_ROWS + 1 }, (_, i) => ({
      id: String(i),
      name: `Item ${i}`,
      score: 90,
      weight: 1,
    })),
    customRemainingScore: 80,
  });
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.error, 'tooManyRows');

  const zeroTotal = calculateWeightedGrade({
    rows: [{ id: '1', name: 'A', score: 90, weight: 0 }],
    customRemainingScore: 80,
  });
  assert.equal(zeroTotal.ok, false);
  if (!zeroTotal.ok) assert.equal(zeroTotal.error, 'zeroTotalWeight');

  const badScore = calculateWeightedGrade({
    rows: [{ id: '1', name: 'A', score: Number.NaN, weight: 20 }],
    customRemainingScore: 80,
  });
  assert.equal(badScore.ok, false);
  if (!badScore.ok) assert.equal(badScore.error, 'invalidRowScore');

  const badWeight = calculateWeightedGrade({
    rows: [{ id: '1', name: 'A', score: 90, weight: 105 }],
    customRemainingScore: 80,
  });
  assert.equal(badWeight.ok, false);
  if (!badWeight.ok) assert.equal(badWeight.error, 'invalidRowWeight');

  const badCustom = calculateWeightedGrade({
    rows: [{ id: '1', name: 'A', score: 90, weight: 50 }],
    customRemainingScore: -5,
  });
  assert.equal(badCustom.ok, false);
  if (!badCustom.ok) assert.equal(badCustom.error, 'invalidCustomScore');
});

test('formula and copy summaries print numbers with the supplied locale formatter', () => {
  const comma = (value: number) => String(value).replace('.', ',');
  const final = calculateFinalNeeded(DEFAULT_FINAL_NEEDED);
  const weighted = calculateWeightedGrade({
    rows: DEFAULT_WEIGHTED_ROWS,
    customRemainingScore: DEFAULT_CUSTOM_REMAINING_SCORE,
  });
  assert.equal(final.ok, true);
  assert.equal(weighted.ok, true);
  if (!final.ok || !weighted.ok) return;

  assert.equal(buildFinalNeededFormula(final.value, comma), '(90 - 86 × 0,7) ÷ 0,3 = 99,33%');
  const labels = {
    current: 'c',
    target: 't',
    finalWeight: 'w',
    required: 'r',
    minPossible: 'min',
    maxPossible: 'max',
    statusText: 's',
  };
  assert.match(buildFinalNeededSummary(final.value, labels, comma), /r: 99,33% \(s\)\nmin: 60,2%/);
  assert.match(buildFinalNeededSummary(final.value, labels), /r: 99\.33% \(s\)/);
  const summary = buildWeightedSummary(
    weighted.value,
    {
      currentAvg: 'a',
      totalWeight: 't',
      remainingWeight: 'r',
      ifZero: 'z',
      ifHundred: 'h',
      ifCustom: 'x',
    },
    comma,
  );
  assert.match(summary, /z: 60,2%\nh: 90,2%\nx: 85,7%/);
});

test('status follows the score as shown to two decimals', () => {
  // 100.00444% prints as 100.00%, so the target is achievable with no extra credit to report.
  const top = calculateFinalNeeded({ currentGrade: 76.36, targetGrade: 87, finalWeight: 45 });
  assert.equal(top.ok, true);
  if (!top.ok) return;
  assert.equal(roundTo(top.value.requiredFinal, 2), 100);
  assert.equal(top.value.status, 'achievable');
  assert.equal(top.value.extraCreditNeeded, 0);

  // 0.0033% prints as 0.00%, so the target is already guaranteed.
  const bottom = calculateFinalNeeded({ currentGrade: 86, targetGrade: 60.201, finalWeight: 30 });
  assert.equal(bottom.ok, true);
  if (!bottom.ok) return;
  assert.equal(roundTo(bottom.value.requiredFinal, 2), 0);
  assert.equal(bottom.value.status, 'guaranteed');
});

test('every locale pack keeps title at 60 and description at 155 characters or fewer', () => {
  const dir = new URL('../src/apps/final-grade-calculator/locales/', import.meta.url);
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const pack = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(pack.title.length <= 60, `${file} title is ${pack.title.length} characters`);
    assert.ok(
      pack.description.length <= 155,
      `${file} description is ${pack.description.length} characters`,
    );
  }
});

test('send to final exam carries the remaining weight only when it shows above 0%', () => {
  const carry = (...weights: number[]) => {
    const res = calculateWeightedGrade({
      rows: weights.map((weight, i) => ({ id: String(i), name: 'x', score: 80, weight })),
      customRemainingScore: 80,
    });
    assert.ok(res.ok);
    return carryToFinal(res.value);
  };

  assert.deepEqual(carry(40, 30), { currentGrade: '80', finalWeight: '30' });
  // Boundary: 0.01% is the smallest remaining weight that shows.
  assert.equal(carry(99.99).finalWeight, '0.01');
  // Three thirds leave 0.001%, which would send "0" and trigger the weight range error.
  assert.equal(carry(33.333, 33.333, 33.333).finalWeight, null);
  assert.equal(carry(50, 50).finalWeight, null);
  assert.equal(carry(60, 60).finalWeight, null);
});

test('repeated row buttons have accessible names that say which row they act on', () => {
  const app = readFileSync(
    new URL('../src/apps/final-grade-calculator/App.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(app.includes('aria-label={`${ui.removeRow} ${idx + 1}`}'));
  assert.ok(app.includes('aria-label={`${ui.applyTarget}: ${row.letter ?? ui.gradePass}`}'));
});
