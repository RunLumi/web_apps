import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  BAYES_PRESETS,
  buildSummary,
  DEFAULT_FALSE_POSITIVE_PERCENT,
  DEFAULT_POPULATION,
  DEFAULT_PRIOR_PERCENT,
  DEFAULT_SENSITIVITY_PERCENT,
  calculateBayes,
  convertInputValue,
  formatCount,
  formatPercent,
  formatPositiveShare,
  formatProbability,
  formatRatio,
  parseAndValidateInputs,
} from '../src/apps/bayes-theorem-calculator/bayes.ts';

function assertClose(actual: number, expected: number, epsilon = 1e-9, message?: string) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    message ?? `Expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

test('default base-rate example matches worked values exactly', () => {
  const parsed = parseAndValidateInputs(
    String(DEFAULT_PRIOR_PERCENT),
    String(DEFAULT_SENSITIVITY_PERCENT),
    String(DEFAULT_FALSE_POSITIVE_PERCENT),
    String(DEFAULT_POPULATION),
    'percent',
  );
  if (!parsed.ok) assert.fail(parsed.error);

  const res = calculateBayes(parsed.value);
  if (!res.ok) assert.fail(res.error);

  const v = res.value;
  assertClose(v.evidencePositive, 0.0594);
  assert.equal(formatPercent(v.evidencePositive), '5.94%');

  assertClose(v.posterior, 1 / 6);
  assert.equal(formatPercent(v.posterior), '16.67%');

  assertClose(v.falseDiscoveryRate, 5 / 6);
  assert.equal(formatPercent(v.falseDiscoveryRate), '83.33%');

  assert.notEqual(v.npv, null);
  assertClose(v.npv!, 9405 / 9406);
  assert.equal(formatPercent(v.npv), '99.99%');

  assert.notEqual(v.lrPositive, null);
  assertClose(v.lrPositive!, 19.8);
  assert.equal(formatRatio(v.lrPositive), '19.80');

  assert.notEqual(v.lrNegative, null);
  assertClose(v.lrNegative!, 0.01 / 0.95);
  assert.equal(formatRatio(v.lrNegative), '0.0105');

  assertClose(v.priorOdds, 1 / 99);
  assertClose(v.posteriorOdds, 0.2);

  assert.equal(v.frequencies.tp, 99);
  assert.equal(v.frequencies.fn, 1);
  assert.equal(v.frequencies.fp, 495);
  assert.equal(v.frequencies.tn, 9405);
  assert.equal(v.frequencies.totalHypothesis, 100);
  assert.equal(v.frequencies.totalNotHypothesis, 9900);
  assert.equal(v.frequencies.totalPositive, 594);
  assert.equal(v.frequencies.totalNegative, 9406);
  assert.equal(formatCount(v.frequencies.tn), '9,405');
});

test('all four presets calculate accurate posteriors, NPV, likelihood ratios, and counts', () => {
  assert.equal(BAYES_PRESETS.length, 4);

  const expectedById: Record<
    string,
    { posterior: number; evidence: number; tp: number; fn: number; fp: number; tn: number; lrPos: number; lrNeg: number }
  > = {
    'base-rate': {
      posterior: 99 / 594,
      evidence: 0.0594,
      tp: 99,
      fn: 1,
      fp: 495,
      tn: 9405,
      lrPos: 19.8,
      lrNeg: 0.01 / 0.95,
    },
    'spam-filter': {
      posterior: 1800 / 2200,
      evidence: 0.22,
      tp: 1800,
      fn: 200,
      fp: 400,
      tn: 7600,
      lrPos: 18,
      lrNeg: 0.1 / 0.95,
    },
    'manufacturing-qa': {
      posterior: 190 / 484,
      evidence: 0.0484,
      tp: 190,
      fn: 10,
      fp: 294,
      tn: 9506,
      lrPos: 0.95 / 0.03,
      lrNeg: 0.05 / 0.97,
    },
    'coin-bias': {
      posterior: 4000 / 6500,
      evidence: 0.65,
      tp: 4000,
      fn: 1000,
      fp: 2500,
      tn: 2500,
      lrPos: 1.6,
      lrNeg: 0.4,
    },
  };

  for (const preset of BAYES_PRESETS) {
    const parsed = parseAndValidateInputs(
      String(preset.priorPercent),
      String(preset.sensitivityPercent),
      String(preset.falsePositivePercent),
      String(preset.population),
      'percent',
    );
    if (!parsed.ok) assert.fail(`${preset.id}: ${parsed.error}`);

    const res = calculateBayes(parsed.value);
    if (!res.ok) assert.fail(`${preset.id}: ${res.error}`);

    const exp = expectedById[preset.id];
    assertClose(res.value.posterior, exp.posterior, 1e-9, `${preset.id} posterior`);
    assertClose(res.value.evidencePositive, exp.evidence, 1e-9, `${preset.id} evidence`);
    assertClose(res.value.lrPositive!, exp.lrPos, 1e-9, `${preset.id} lrPos`);
    assertClose(res.value.lrNegative!, exp.lrNeg, 1e-9, `${preset.id} lrNeg`);
    assert.equal(res.value.frequencies.tp, exp.tp, `${preset.id} TP`);
    assert.equal(res.value.frequencies.fn, exp.fn, `${preset.id} FN`);
    assert.equal(res.value.frequencies.fp, exp.fp, `${preset.id} FP`);
    assert.equal(res.value.frequencies.tn, exp.tn, `${preset.id} TN`);
  }
});

test('probability mode matches percent mode and conversion helper avoids float noise', () => {
  const parsedPct = parseAndValidateInputs('20', '90', '5', '10000', 'percent');
  const parsedProb = parseAndValidateInputs('0.2', '0.9', '0.05', '10000', 'probability');
  if (!parsedPct.ok) assert.fail(parsedPct.error);
  if (!parsedProb.ok) assert.fail(parsedProb.error);

  const resPct = calculateBayes(parsedPct.value);
  const resProb = calculateBayes(parsedProb.value);
  if (!resPct.ok) assert.fail(resPct.error);
  if (!resProb.ok) assert.fail(resProb.error);

  assertClose(resPct.value.posterior, resProb.value.posterior);
  assert.equal(convertInputValue('5', 'percent', 'probability'), '0.05');
  assert.equal(convertInputValue('0.07', 'probability', 'percent'), '7');
  assert.equal(convertInputValue('abc', 'percent', 'probability'), 'abc');
  assert.equal(formatProbability(resProb.value.posterior), '0.8182');
});

test('zero positive evidence P(E) = 0 returns zero_evidence error', () => {
  const cases = [
    { prior: 0, sensitivity: 0.99, falsePositiveRate: 0, population: 1000 },
    { prior: 0.5, sensitivity: 0, falsePositiveRate: 0, population: 1000 },
    { prior: 1, sensitivity: 0, falsePositiveRate: 0.5, population: 1000 },
  ];

  for (const input of cases) {
    const res = calculateBayes(input);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.field, 'evidence');
      assert.equal(res.error, 'zero_evidence');
    }
  }
});

test('edge cases: P(¬E)=0 yields null NPV; FPR=0 yields infinite LR+; counts always sum to population', () => {
  const allPos = calculateBayes({
    prior: 0.4,
    sensitivity: 1,
    falsePositiveRate: 1,
    population: 1000,
  });
  if (!allPos.ok) assert.fail(allPos.error);
  assertClose(allPos.value.posterior, 0.4);
  assert.equal(allPos.value.npv, null);
  assert.equal(allPos.value.falseOmissionRate, null);
  assert.equal(allPos.value.lrNegative, null);
  assert.equal(formatPercent(allPos.value.npv), '—');
  assert.equal(formatRatio(allPos.value.lrNegative), '—');

  const zeroFpr = calculateBayes({
    prior: 0.1,
    sensitivity: 0.8,
    falsePositiveRate: 0,
    population: 1000,
  });
  if (!zeroFpr.ok) assert.fail(zeroFpr.error);
  assertClose(zeroFpr.value.posterior, 1);
  assert.equal(zeroFpr.value.lrPositive, Number.POSITIVE_INFINITY);
  assert.equal(formatRatio(zeroFpr.value.lrPositive), '∞');

  const oddPop = calculateBayes({
    prior: 0.0133,
    sensitivity: 0.917,
    falsePositiveRate: 0.0413,
    population: 1234,
  });
  if (!oddPop.ok) assert.fail(oddPop.error);
  const f = oddPop.value.frequencies;
  assert.equal(f.tp + f.fn + f.fp + f.tn, 1234);
  assert.equal(f.totalPositive + f.totalNegative, 1234);
  assert.equal(f.totalHypothesis + f.totalNotHypothesis, 1234);
});

test('validation rejects empty, non-numeric, out-of-range, and invalid population values', () => {
  const emptyPrior = parseAndValidateInputs('', '99', '5', '10000', 'percent');
  assert.equal(emptyPrior.ok, false);
  if (!emptyPrior.ok) {
    assert.equal(emptyPrior.field, 'prior');
    assert.equal(emptyPrior.error, 'empty');
  }

  const badNum = parseAndValidateInputs('1', 'abc', '5', '10000', 'percent');
  assert.equal(badNum.ok, false);
  if (!badNum.ok) {
    assert.equal(badNum.field, 'sensitivity');
    assert.equal(badNum.error, 'invalid_number');
  }

  const pctOver = parseAndValidateInputs('101', '99', '5', '10000', 'percent');
  assert.equal(pctOver.ok, false);
  if (!pctOver.ok) {
    assert.equal(pctOver.field, 'prior');
    assert.equal(pctOver.error, 'out_of_range_percent');
  }

  const probOver = parseAndValidateInputs('0.1', '1.2', '0.05', '10000', 'probability');
  assert.equal(probOver.ok, false);
  if (!probOver.ok) {
    assert.equal(probOver.field, 'sensitivity');
    assert.equal(probOver.error, 'out_of_range_probability');
  }

  const probNeg = parseAndValidateInputs('0.1', '0.9', '-0.01', '10000', 'probability');
  assert.equal(probNeg.ok, false);
  if (!probNeg.ok) {
    assert.equal(probNeg.field, 'falsePositiveRate');
    assert.equal(probNeg.error, 'out_of_range_probability');
  }

  const popFloat = parseAndValidateInputs('1', '99', '5', '1000.5', 'percent');
  assert.equal(popFloat.ok, false);
  if (!popFloat.ok) {
    assert.equal(popFloat.field, 'population');
    assert.equal(popFloat.error, 'not_integer');
  }

  const popSmall = parseAndValidateInputs('1', '99', '5', '5', 'percent');
  assert.equal(popSmall.ok, false);
  if (!popSmall.ok) {
    assert.equal(popSmall.field, 'population');
    assert.equal(popSmall.error, 'population_out_of_range');
  }

  const directInvalid = calculateBayes({
    prior: -0.1,
    sensitivity: 0.9,
    falsePositiveRate: 0.05,
    population: 1000,
  });
  assert.equal(directInvalid.ok, false);
  if (!directInvalid.ok) {
    assert.equal(directInvalid.field, 'prior');
    assert.equal(directInvalid.error, 'out_of_range_probability');
  }
});

function compute(prior: number, sensitivity: number, falsePositiveRate: number) {
  const res = calculateBayes({ prior, sensitivity, falsePositiveRate, population: 10000 });
  if (!res.ok) assert.fail(res.error);
  return res.value;
}

test('values that are not 0 or 1 are never printed as 0% or 100%', () => {
  const rare = compute(0.000001, 0.99, 0.05);
  assert.equal(formatPercent(rare.posterior), '<0.01%');
  assert.equal(formatProbability(rare.posterior), '<0.0001');
  assert.equal(formatRatio(rare.priorOdds), '<0.0001');
  assert.equal(formatPercent(rare.npv), '>99.99%');
  assert.equal(formatProbability(rare.npv), '>0.9999');
  assert.equal(formatPercent(rare.posterior, 2, 'de'), '<0,01\u00a0%');
  // The bounds themselves, and values that round inside them, are unchanged.
  assert.equal(formatPercent(0), '0.00%');
  assert.equal(formatPercent(1), '100.00%');
  assert.equal(formatProbability(1), '1.0000');
  assert.equal(formatPercent(0.0001), '0.01%');
  assert.equal(formatPercent(9405 / 9406), '99.99%');
});

test('a prior typed as -0 prints as zero, and a negative prior is still rejected', () => {
  const zero = parseAndValidateInputs('-0', '99', '5', '10000', 'percent');
  if (!zero.ok) assert.fail(zero.error);
  const res = calculateBayes(zero.value);
  if (!res.ok) assert.fail(res.error);
  assert.equal(formatPercent(res.value.posterior), '0.00%');
  assert.equal(parseAndValidateInputs('-1', '99', '5', '10000', 'percent').ok, false);
});

test('copy summary says Undefined where the page does, and prints infinity', () => {
  const ui = {
    undefinedValue: 'Undefined',
    statNpvLabel: 'NPV',
    statLrPosLabel: 'LR+',
    statLrNegLabel: 'LR-',
  };
  const allPositive = buildSummary(compute(0.4, 1, 1), ui);
  assert.match(allPositive, /^NPV: Undefined$/m);
  assert.match(allPositive, /^LR-: Undefined$/m);
  assert.match(allPositive, /^LR\+: 1\.00$/m);
  assert.ok(!allPositive.includes('—'));
  assert.match(buildSummary(compute(0.1, 0.8, 0), ui), /^LR\+: ∞$/m);
});

test('the positive share shows a fraction only when the rounded counts reproduce the posterior', () => {
  const share = (prior: number, falsePositiveRate: number, population: number) => {
    const res = calculateBayes({ prior, sensitivity: 0.99, falsePositiveRate, population });
    if (!res.ok) assert.fail(res.error);
    return formatPositiveShare(res.value);
  };
  assert.equal(share(0.01, 0.05, 10000), '99 / 594 = 16.67%');
  // Boundary: the smallest population and a population too small for the rates.
  assert.equal(share(0.01, 0.05, 10), '16.67%');
  assert.equal(share(0.01, 0.05, 150), '16.67%');
  // Failure path: no whole positive result at all must not read "0 / 0".
  assert.equal(share(0.00001, 0, 10000), '100.00%');
});

test('the page keeps a live region that announces the posterior', () => {
  const app = fs.readFileSync(
    new URL('../src/apps/bayes-theorem-calculator/App.tsx', import.meta.url),
    'utf8',
  );
  assert.match(app, /<p className="tw:sr-only" role="status">\s*\{result \?/);
});
