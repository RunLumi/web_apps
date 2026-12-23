import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFlipCsv,
  calculateFlip,
  DEFAULT_FLIP_INPUT,
  type FlipInput,
} from '../src/apps/house-flip-calculator/flip.ts';

function assertClose(actual: number | null, expected: number, eps = 1e-6) {
  assert.notEqual(actual, null);
  assert(
    Math.abs((actual as number) - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

test('calculateFlip matches worked default example exactly', () => {
  const res = calculateFlip(DEFAULT_FLIP_INPUT);
  assert.notEqual(res, null);
  if (!res) return;

  assertClose(res.mao70, 225000);
  assertClose(res.vsMaoDelta, 5000);
  assert.equal(res.passes70Rule, true);
  assertClose(res.loanAmount, 176000);
  assertClose(res.downPayment, 44000);
  assertClose(res.buyClosingCost, 6600);
  assertClose(res.sellClosingCost, 32000);
  assertClose(res.totalHoldingCost, 7200);
  assertClose(res.totalInterestCost, 8800);
  assertClose(res.loanPointsCost, 3520);
  assertClose(res.totalFinancingCost, 12320);
  assertClose(res.totalProjectCost, 333120);
  assertClose(res.cashRequired, 125120);
  assertClose(res.netProfit, 66880);
  assertClose(res.roiPct, 20.076849, 1e-5);
  assertClose(res.cashOnCashRoiPct, 53.452685, 1e-5);
  assertClose(res.annualizedRoiPct, 106.905371, 1e-5);
  assertClose(res.breakEvenArv, 327304.347826, 1e-5);
});

test('handles all-cash flip with loanPct = 0 and zero financing costs', () => {
  const res = calculateFlip({
    ...DEFAULT_FLIP_INPUT,
    loanPct: 0,
  });
  assert.notEqual(res, null);
  if (!res) return;

  assertClose(res.loanAmount, 0);
  assertClose(res.downPayment, 220000);
  assertClose(res.totalInterestCost, 0);
  assertClose(res.loanPointsCost, 0);
  assertClose(res.totalFinancingCost, 0);
  assertClose(res.totalProjectCost, 320800);
  assertClose(res.cashRequired, 288800);
  assertClose(res.netProfit, 79200);
  assertClose(res.cashOnCashRoiPct, (79200 / 288800) * 100);
  assertClose(res.annualizedRoiPct, ((79200 / 288800) * 100) * 2);
});

test('handles over-MAO deal and exact-MAO boundary', () => {
  const overMao = calculateFlip({
    ...DEFAULT_FLIP_INPUT,
    purchasePrice: 240000,
  });
  assert.notEqual(overMao, null);
  if (overMao) {
    assertClose(overMao.mao70, 225000);
    assertClose(overMao.vsMaoDelta, -15000);
    assert.equal(overMao.passes70Rule, false);
  }

  const exactMao = calculateFlip({
    ...DEFAULT_FLIP_INPUT,
    purchasePrice: 225000,
  });
  assert.notEqual(exactMao, null);
  if (exactMao) {
    assertClose(exactMao.vsMaoDelta, 0);
    assert.equal(exactMao.passes70Rule, true);
  }
});

test('handles negative net profit when costs exceed ARV', () => {
  const lossDeal = calculateFlip({
    ...DEFAULT_FLIP_INPUT,
    arv: 300000,
    purchasePrice: 230000,
    rehabCost: 70000,
  });
  assert.notEqual(lossDeal, null);
  if (!lossDeal) return;

  assert(lossDeal.netProfit < 0);
  assert(lossDeal.roiPct < 0);
  assert(lossDeal.cashOnCashRoiPct !== null && lossDeal.cashOnCashRoiPct < 0);
  assert(lossDeal.annualizedRoiPct !== null && lossDeal.annualizedRoiPct < 0);
  assert(lossDeal.breakEvenArv > 300000);
  assert.equal(lossDeal.passes70Rule, false);
});

test('handles zero cash required with null cash-on-cash and annualized ROI', () => {
  const zeroCash = calculateFlip({
    ...DEFAULT_FLIP_INPUT,
    loanPct: 100,
    rehabCost: 0,
    buyClosingPct: 0,
    monthlyHoldingCost: 0,
    interestRatePct: 0,
    loanPointsPct: 0,
  });
  assert.notEqual(zeroCash, null);
  if (!zeroCash) return;

  assertClose(zeroCash.cashRequired, 0);
  assert.equal(zeroCash.cashOnCashRoiPct, null);
  assert.equal(zeroCash.annualizedRoiPct, null);
});

test('handles valid boundary values accurately', () => {
  const minBounds = calculateFlip({
    arv: 1,
    purchasePrice: 1,
    rehabCost: 0,
    holdingMonths: 1,
    monthlyHoldingCost: 0,
    buyClosingPct: 0,
    sellClosingPct: 0,
    loanPct: 0,
    interestRatePct: 0,
    loanPointsPct: 0,
  });
  assert.notEqual(minBounds, null);
  if (minBounds) {
    assertClose(minBounds.mao70, 0.7);
    assertClose(minBounds.netProfit, 0);
    assertClose(minBounds.breakEvenArv, 1);
  }

  const maxBounds = calculateFlip({
    arv: 1e9,
    purchasePrice: 1e9,
    rehabCost: 0,
    holdingMonths: 60,
    monthlyHoldingCost: 1000,
    buyClosingPct: 25,
    sellClosingPct: 25,
    loanPct: 100,
    interestRatePct: 50,
    loanPointsPct: 15,
  });
  assert.notEqual(maxBounds, null);
});

test('returns null for out-of-bounds or non-finite inputs', () => {
  const invalidCases: Partial<FlipInput>[] = [
    { arv: 0 },
    { arv: -50000 },
    { arv: 1e9 + 1 },
    { purchasePrice: 0 },
    { purchasePrice: -100 },
    { purchasePrice: 1e9 + 1 },
    { rehabCost: -1 },
    { holdingMonths: 0.9 },
    { holdingMonths: 60.1 },
    { monthlyHoldingCost: -1 },
    { buyClosingPct: -0.1 },
    { buyClosingPct: 25.1 },
    { sellClosingPct: -0.1 },
    { sellClosingPct: 25.1 },
    { loanPct: -0.1 },
    { loanPct: 100.1 },
    { interestRatePct: -0.1 },
    { interestRatePct: 50.1 },
    { loanPointsPct: -0.1 },
    { loanPointsPct: 15.1 },
    { arv: Number.NaN },
    { purchasePrice: Number.POSITIVE_INFINITY },
    { rehabCost: Number.NEGATIVE_INFINITY },
  ];

  for (const patch of invalidCases) {
    assert.equal(
      calculateFlip({ ...DEFAULT_FLIP_INPUT, ...patch }),
      null,
      `Expected null for patch ${JSON.stringify(patch)}`,
    );
  }
});

test('buildFlipCsv outputs RFC-4180 CSV with escaping and N/A handling', () => {
  const res = calculateFlip(DEFAULT_FLIP_INPUT);
  assert.notEqual(res, null);
  if (res) {
    const csv = buildFlipCsv(res, {
      costItem: 'Line, "Item"',
      amount: 'Amount',
      netProfit: 'Net profit',
      mao70: '70% rule MAO',
      rule70Status: '70% rule status',
      passBadge: 'Pass',
      overMaoBadge: 'Over MAO',
      breakEvenArv: 'Break-even ARV',
      notApplicable: 'N/A',
    });

    const lines = csv.split('\r\n');
    assert.equal(lines[0], '"Line, ""Item""",Amount');
    assert(lines.some((line) => line === 'Net profit,66880.00'));
    assert(lines.some((line) => line === '70% rule MAO,225000.00'));
    assert(lines.some((line) => line === '70% rule status,Pass'));
    assert(lines.some((line) => line === 'Break-even ARV,327304.35'));
  }

  const zeroCashRes = calculateFlip({
    ...DEFAULT_FLIP_INPUT,
    loanPct: 100,
    rehabCost: 0,
    buyClosingPct: 0,
    monthlyHoldingCost: 0,
    interestRatePct: 0,
    loanPointsPct: 0,
  });
  assert.notEqual(zeroCashRes, null);
  if (zeroCashRes) {
    const csv = buildFlipCsv(zeroCashRes, {
      cashOnCashRoiPct: 'Cash-on-cash ROI',
      annualizedRoiPct: 'Annualized ROI',
      notApplicable: 'N/A',
    });
    const lines = csv.split('\r\n');
    assert(lines.some((line) => line === 'Cash-on-cash ROI,N/A'));
    assert(lines.some((line) => line === 'Annualized ROI,N/A'));
  }
});

test('a deal priced exactly at the 70% rule passes despite binary rounding', () => {
  const exact = calculateFlip({
    ...DEFAULT_FLIP_INPUT,
    arv: 90000,
    purchasePrice: 63000,
    rehabCost: 0,
  });
  assert.notEqual(exact, null);
  if (exact) {
    assert.equal(exact.mao70, 63000);
    assert.equal(exact.vsMaoDelta, 0);
    assert.equal(exact.passes70Rule, true);
  }
});

test('returns null instead of an Infinity result when a holding cost overflows', () => {
  assert.equal(calculateFlip({ ...DEFAULT_FLIP_INPUT, monthlyHoldingCost: 1e308 }), null);
});
