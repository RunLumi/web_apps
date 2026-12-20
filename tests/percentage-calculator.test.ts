import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCalculationSummary,
  calculateAdjustByPercent,
  calculatePercentChange,
  calculatePercentOf,
  calculateReversePercent,
  calculateSuccessiveChanges,
  calculateWhatPercent,
  DEFAULT_INPUTS,
  fmtPlain,
  fmtSigned,
  MAX_AMOUNT,
  MAX_PERCENT,
  normalizeZero,
} from '../src/apps/percentage-calculator/percent.ts';

const EPS = 1e-9;

test('percent change default 80 -> 100 matches worked example exactly', () => {
  const res = calculatePercentChange(DEFAULT_INPUTS.changeFrom, DEFAULT_INPUTS.changeTo);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.delta, 20);
  assert.ok(Math.abs(res.value.percentChange - 25) < EPS);
  assert.ok(Math.abs(res.value.multiplier - 1.25) < EPS);
  assert.ok(Math.abs(res.value.symmetricDiffPct - (20 / 90) * 100) < EPS);
  assert.equal(res.value.percentagePoints, 20);
  assert.equal(res.value.isIncrease, true);
  assert.equal(res.value.isDecrease, false);
  assert.equal(res.value.isFlat, false);
  assert.equal(res.value.bars.length, 2);
  assert.ok(Math.abs(res.value.bars[0].widthPct - 80) < EPS);
  assert.equal(res.value.bars[1].widthPct, 100);
  assert.ok(res.value.steps.length >= 3);
});

test('percent change handles decreases, flat values, and negative starting values', () => {
  const dec = calculatePercentChange(200, 150);
  if (!dec.ok) assert.fail(dec.error);
  assert.equal(dec.value.delta, -50);
  assert.ok(Math.abs(dec.value.percentChange - -25) < EPS);
  assert.ok(Math.abs(dec.value.multiplier - 0.75) < EPS);
  assert.equal(dec.value.isDecrease, true);

  const flat = calculatePercentChange(50, 50);
  if (!flat.ok) assert.fail(flat.error);
  assert.equal(flat.value.delta, 0);
  assert.equal(flat.value.percentChange, 0);
  assert.equal(flat.value.symmetricDiffPct, 0);
  assert.equal(flat.value.multiplier, 1);
  assert.equal(flat.value.isFlat, true);

  const neg = calculatePercentChange(-100, -80);
  if (!neg.ok) assert.fail(neg.error);
  assert.equal(neg.value.delta, 20);
  assert.ok(Math.abs(neg.value.percentChange - 20) < EPS);
  assert.ok(Math.abs(neg.value.multiplier - 0.8) < EPS);
});

test('reverse original recovers exact pre-increase and pre-discount prices', () => {
  const res = calculateReversePercent(DEFAULT_INPUTS.reverseFinal, DEFAULT_INPUTS.reversePercent);
  if (!res.ok) assert.fail(res.error);

  assert.ok(Math.abs(res.value.originalBeforeIncrease - 100) < EPS);
  assert.ok(Math.abs(res.value.removedIncreaseAmount - 20) < EPS);
  assert.ok(Math.abs(res.value.naiveDecreaseMistake - 96) < EPS);
  assert.ok(Math.abs(res.value.naiveIncreaseGap - 4) < EPS);

  if (res.value.originalBeforeDiscount === null) assert.fail('expected discount reversal');
  assert.ok(Math.abs(res.value.originalBeforeDiscount - 150) < EPS);
  assert.ok(
    res.value.removedDiscountAmount !== null &&
      Math.abs(res.value.removedDiscountAmount - 30) < EPS,
  );
  assert.ok(
    res.value.naiveIncreaseMistake !== null &&
      Math.abs(res.value.naiveIncreaseMistake - 144) < EPS,
  );
  assert.ok(
    res.value.naiveDiscountGap !== null && Math.abs(res.value.naiveDiscountGap - 6) < EPS,
  );
  assert.equal(res.value.bars.length, 3);
});

test('reverse original handles 100% discount gracefully as unavailable', () => {
  const res = calculateReversePercent(120, 100);
  if (!res.ok) assert.fail(res.error);

  assert.ok(Math.abs(res.value.originalBeforeIncrease - 60) < EPS);
  assert.equal(res.value.originalBeforeDiscount, null);
  assert.equal(res.value.discountMultiplier, null);
  assert.equal(res.value.removedDiscountAmount, null);
  assert.equal(res.value.bars.length, 2);

  const zeroPct = calculateReversePercent(120, 0);
  if (!zeroPct.ok) assert.fail(zeroPct.error);
  assert.equal(zeroPct.value.originalBeforeIncrease, 120);
  assert.equal(zeroPct.value.originalBeforeDiscount, 120);
});

test('X% of Y computes part, remainder, multiplier, and stacked bar flag', () => {
  const res = calculatePercentOf(DEFAULT_INPUTS.ofPercent, DEFAULT_INPUTS.ofWhole);
  if (!res.ok) assert.fail(res.error);

  assert.ok(Math.abs(res.value.part - 36) < EPS);
  assert.ok(Math.abs(res.value.remainder - 204) < EPS);
  assert.ok(Math.abs(res.value.remainderPct - 85) < EPS);
  assert.ok(Math.abs(res.value.multiplier - 0.15) < EPS);
  assert.equal(res.value.isStackedPart, true);
  assert.ok(Math.abs(res.value.bars[0].widthPct - 15) < EPS);
  assert.ok(Math.abs(res.value.bars[1].widthPct - 85) < EPS);

  const over = calculatePercentOf(150, 80);
  if (!over.ok) assert.fail(over.error);
  assert.ok(Math.abs(over.value.part - 120) < EPS);
  assert.equal(over.value.isStackedPart, false);
});

test('X is what % of Y computes ratio, percentage, and remainder', () => {
  const res = calculateWhatPercent(DEFAULT_INPUTS.whatPart, DEFAULT_INPUTS.whatWhole);
  if (!res.ok) assert.fail(res.error);

  assert.ok(Math.abs(res.value.percent - 25) < EPS);
  assert.ok(Math.abs(res.value.ratio - 0.25) < EPS);
  assert.ok(Math.abs(res.value.remaining - 135) < EPS);
  assert.ok(Math.abs(res.value.remainingPct - 75) < EPS);
  assert.equal(res.value.isStackedPart, true);

  const overWhole = calculateWhatPercent(270, 180);
  if (!overWhole.ok) assert.fail(overWhole.error);
  assert.ok(Math.abs(overWhole.value.percent - 150) < EPS);
  assert.equal(overWhole.value.isStackedPart, false);
});

test('increase / decrease by % computes both directions cleanly', () => {
  const inc = calculateAdjustByPercent(DEFAULT_INPUTS.adjustBase, DEFAULT_INPUTS.adjustPercent, 'increase');
  if (!inc.ok) assert.fail(inc.error);

  assert.ok(Math.abs(inc.value.increasedValue - 230) < EPS);
  assert.ok(Math.abs(inc.value.increaseDelta - 30) < EPS);
  assert.ok(Math.abs(inc.value.increaseMultiplier - 1.15) < EPS);
  assert.ok(Math.abs(inc.value.decreasedValue - 170) < EPS);
  assert.ok(Math.abs(inc.value.decreaseDelta - -30) < EPS);
  assert.ok(Math.abs(inc.value.decreaseMultiplier - 0.85) < EPS);
  assert.ok(Math.abs(inc.value.primaryValue - 230) < EPS);

  const dec = calculateAdjustByPercent(200, 15, 'decrease');
  if (!dec.ok) assert.fail(dec.error);
  assert.ok(Math.abs(dec.value.primaryValue - 170) < EPS);
  assert.ok(Math.abs(dec.value.primaryDelta - -30) < EPS);
});

test('successive stacker computes -20% then -10% = -28% (not -30%)', () => {
  const res = calculateSuccessiveChanges(DEFAULT_INPUTS.stackBase, DEFAULT_INPUTS.stackChanges);
  if (!res.ok) assert.fail(res.error);

  assert.ok(Math.abs(res.value.netMultiplier - 0.72) < EPS);
  assert.ok(Math.abs(res.value.netChangePct - -28) < EPS);
  assert.ok(Math.abs(res.value.naiveSumPct - -30) < EPS);
  assert.ok(Math.abs(res.value.compoundingGapPp - 2) < EPS);
  assert.ok(Math.abs(res.value.finalValue - 72) < EPS);
  assert.ok(Math.abs(res.value.totalDelta - -28) < EPS);
  assert.equal(res.value.rows.length, 2);
  assert.ok(Math.abs(res.value.rows[0].runningValue - 80) < EPS);
  assert.ok(Math.abs(res.value.rows[1].runningValue - 72) < EPS);
  assert.ok(Math.abs(res.value.rows[1].stepDelta - -8) < EPS);

  // Classic +20% then -20% equals -4% (not 0%)
  const bounce = calculateSuccessiveChanges(100, [20, -20]);
  if (!bounce.ok) assert.fail(bounce.error);
  assert.ok(Math.abs(bounce.value.netChangePct - -4) < EPS);
  assert.ok(Math.abs(bounce.value.finalValue - 96) < EPS);

  // Max 5 steps allowed, including -100% wiping out remaining value
  const fiveSteps = calculateSuccessiveChanges(100, [10, 10, -10, -5, -100]);
  if (!fiveSteps.ok) assert.fail(fiveSteps.error);
  assert.equal(fiveSteps.value.finalValue, 0);
  assert.equal(fiveSteps.value.netChangePct, -100);
});

test('strict validation rejects invalid numbers, division by zero, and out-of-bounds inputs', () => {
  assert.deepEqual(calculatePercentChange(0, 100), { ok: false, error: 'fromCannotBeZero' });
  assert.deepEqual(calculatePercentChange(Number.NaN, 10), { ok: false, error: 'invalidNumber' });
  assert.deepEqual(calculatePercentChange(MAX_AMOUNT + 1, 10), { ok: false, error: 'outOfRange' });

  assert.deepEqual(calculateReversePercent(100, -5), {
    ok: false,
    error: 'reversePercentNegative',
  });
  assert.deepEqual(calculateReversePercent(100, MAX_PERCENT + 1), {
    ok: false,
    error: 'percentOutOfRange',
  });

  assert.deepEqual(calculatePercentOf(MAX_PERCENT + 1, 100), {
    ok: false,
    error: 'percentOutOfRange',
  });
  assert.deepEqual(calculateWhatPercent(10, 0), { ok: false, error: 'wholeCannotBeZero' });
  assert.deepEqual(calculateAdjustByPercent(100, Number.POSITIVE_INFINITY), {
    ok: false,
    error: 'invalidNumber',
  });

  const emptyChanges: number[] = [];
  assert.deepEqual(calculateSuccessiveChanges(100, emptyChanges), {
    ok: false,
    error: 'stackCountInvalid',
  });
  assert.deepEqual(calculateSuccessiveChanges(100, [10, 10, 10, 10, 10, 10]), {
    ok: false,
    error: 'stackCountInvalid',
  });
  assert.deepEqual(calculateSuccessiveChanges(100, [-101]), {
    ok: false,
    error: 'stackStepTooLow',
  });
});

test('formatting helpers and summary builder handle signed zero and localized labels', () => {
  assert.equal(normalizeZero(-0), 0);
  assert.equal(normalizeZero(1e-15), 0);
  assert.equal(fmtPlain(-0.00000001, 2), '0');
  assert.equal(fmtSigned(25), '+25');
  assert.equal(fmtSigned(-28), '−28');
  assert.equal(fmtSigned(0), '0');

  const change = calculatePercentChange(80, 100);
  if (!change.ok) assert.fail(change.error);
  const summary = buildCalculationSummary(change.value, {
    modeChange: '% Change',
    primaryChangeLabel: 'Percent change',
    differenceLabel: 'Difference',
    multiplierLabel: 'Multiplier',
    symmetricDiffLabel: 'Symmetric % difference',
    percentagePointsLabel: 'Percentage points',
  });
  assert.ok(summary.includes('80 → 100'));
  assert.ok(summary.includes('+25%'));
  assert.ok(summary.includes('1.25×'));
  assert.ok(summary.includes('22.22%'));

  const stack = calculateSuccessiveChanges(100, [-20, -10]);
  if (!stack.ok) assert.fail(stack.error);
  const stackSummary = buildCalculationSummary(stack.value, {
    modeStack: 'Stacked changes',
    netChangeLabel: 'Net stacked change',
    naiveSumLabel: 'Naive sum (wrong)',
    compoundingGapLabel: 'Compounding gap',
    multiplierLabel: 'Multiplier',
  });
  assert.ok(stackSummary.includes('−28%'));
  assert.ok(stackSummary.includes('−30%'));
  assert.ok(stackSummary.includes('+2 pp'));
});
