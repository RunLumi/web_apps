import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_ABS,
  formatFraction,
  formatMixed,
  formatRatio6,
  fromMixed,
  gcd,
  hasMisplacedSign,
  operate,
  parseBigIntInput,
  simplify,
} from '../src/apps/fraction-calculator/fraction.ts';

test('gcd handles positive, negative, zero, and large BigInt values', () => {
  assert.equal(gcd(48n, 64n), 16n);
  assert.equal(gcd(-48n, 64n), 16n);
  assert.equal(gcd(48n, -64n), 16n);
  assert.equal(gcd(17n, 6n), 1n);
  assert.equal(gcd(0n, 5n), 5n);
  assert.equal(gcd(5n, 0n), 5n);
  assert.equal(gcd(0n, 0n), 0n);
  assert.equal(gcd(999_999_999_996n, 12n), 12n);
});

test('simplify reproduces worked examples 48/64 and 17/6 exactly', () => {
  const s1 = simplify(48n, 64n);
  assert.notEqual(s1, null);
  if (!s1) return;
  assert.deepEqual(s1.reduced, { num: 3n, den: 4n });
  assert.equal(s1.gcd, 16n);
  assert.deepEqual(s1.mixed, { sign: 1, whole: 0n, num: 3n, den: 4n });
  assert.equal(s1.decimal, 0.75);
  assert.equal(s1.percent, 75);
  assert.equal(s1.isInteger, false);
  assert.equal(formatFraction(s1.reduced), '3/4');
  assert.equal(formatMixed(s1.mixed), '3/4');

  const s2 = simplify(17n, 6n);
  assert.notEqual(s2, null);
  if (!s2) return;
  assert.deepEqual(s2.reduced, { num: 17n, den: 6n });
  assert.equal(s2.gcd, 1n);
  assert.deepEqual(s2.mixed, { sign: 1, whole: 2n, num: 5n, den: 6n });
  assert.equal(formatFraction(s2.reduced), '17/6');
  assert.equal(formatMixed(s2.mixed), '2 5/6');
  assert.equal(formatRatio6(17n, 6n), '2.833333');
  assert.equal(formatRatio6(1700n, 6n), '283.333333');
  assert.equal(s2.isInteger, false);
});

test('simplify normalizes signs, zero numerator, and integer fractions', () => {
  const negDen = simplify(48n, -64n);
  assert.notEqual(negDen, null);
  if (negDen) {
    assert.deepEqual(negDen.reduced, { num: -3n, den: 4n });
    assert.equal(formatFraction(negDen.reduced), '-3/4');
    assert.equal(formatMixed(negDen.mixed), '-3/4');
  }

  const bothNeg = simplify(-48n, -64n);
  assert.notEqual(bothNeg, null);
  if (bothNeg) {
    assert.deepEqual(bothNeg.reduced, { num: 3n, den: 4n });
  }

  const zero = simplify(0n, -5n);
  assert.notEqual(zero, null);
  if (zero) {
    assert.deepEqual(zero.reduced, { num: 0n, den: 1n });
    assert.equal(zero.gcd, 5n);
    assert.equal(zero.isInteger, true);
    assert.equal(zero.decimal, 0);
    assert.equal(zero.percent, 0);
    assert.equal(formatFraction(zero.reduced), '0');
    assert.equal(formatMixed(zero.mixed), '0');
  }

  const negInt = simplify(-12n, 4n);
  assert.notEqual(negInt, null);
  if (negInt) {
    assert.deepEqual(negInt.reduced, { num: -3n, den: 1n });
    assert.equal(negInt.isInteger, true);
    assert.equal(formatFraction(negInt.reduced), '-3');
    assert.equal(formatMixed(negInt.mixed), '-3');
  }
});

test('simplify enforces zero denominator and MAX_ABS bounds', () => {
  assert.equal(simplify(5n, 0n), null);
  assert.equal(simplify(0n, 0n), null);
  assert.equal(simplify(MAX_ABS + 1n, 2n), null);
  assert.equal(simplify(2n, -(MAX_ABS + 1n)), null);

  const atLimit = simplify(MAX_ABS, 2n);
  assert.notEqual(atLimit, null);
  if (atLimit) {
    assert.deepEqual(atLimit.reduced, { num: MAX_ABS / 2n, den: 1n });
    assert.equal(atLimit.gcd, 2n);
  }
});

test('fromMixed handles positive, negative whole, zero, and overflow cases', () => {
  assert.deepEqual(fromMixed(2n, 5n, 6n), { num: 17n, den: 6n });
  assert.deepEqual(fromMixed(-2n, 1n, 3n), { num: -7n, den: 3n });
  assert.deepEqual(fromMixed(0n, -1n, 3n), { num: -1n, den: 3n });
  assert.deepEqual(fromMixed(2n, 4n, 8n), { num: 5n, den: 2n });
  assert.deepEqual(fromMixed(-2n, 0n, 5n), { num: -2n, den: 1n });
  assert.deepEqual(fromMixed(0n, 0n, 5n), { num: 0n, den: 1n });

  const negMixed = simplify(-7n, 3n);
  assert.notEqual(negMixed, null);
  if (negMixed) {
    assert.equal(formatMixed(negMixed.mixed), '-2 1/3');
  }

  assert.equal(fromMixed(1n, 1n, 0n), null);
  assert.equal(fromMixed(MAX_ABS, 1n, 2n), null);
  assert.equal(fromMixed(MAX_ABS + 1n, 0n, 1n), null);
});

test('operate computes exact +, -, *, / including worked example 3/4 + 5/6', () => {
  const addRes = operate({ num: 3n, den: 4n }, { num: 5n, den: 6n }, 'add');
  assert.notEqual(addRes, null);
  if (addRes) {
    assert.equal(addRes.lcd, 12n);
    assert.deepEqual(addRes.result.reduced, { num: 19n, den: 12n });
    assert.equal(formatFraction(addRes.result.reduced), '19/12');
    assert.equal(formatMixed(addRes.result.mixed), '1 7/12');
    assert.equal(formatRatio6(19n, 12n), '1.583333');
  }

  const subRes = operate({ num: 3n, den: 4n }, { num: 5n, den: 6n }, 'sub');
  assert.notEqual(subRes, null);
  if (subRes) {
    assert.equal(subRes.lcd, 12n);
    assert.deepEqual(subRes.result.reduced, { num: -1n, den: 12n });
  }

  const mulRes = operate({ num: -7n, den: 3n }, { num: 3n, den: 14n }, 'mul');
  assert.notEqual(mulRes, null);
  if (mulRes) {
    assert.deepEqual(mulRes.result.reduced, { num: -1n, den: 2n });
  }

  const divRes = operate({ num: 3n, den: 4n }, { num: 5n, den: 6n }, 'div');
  assert.notEqual(divRes, null);
  if (divRes) {
    assert.deepEqual(divRes.result.reduced, { num: 9n, den: 10n });
  }
});

test('operate handles large exact arithmetic, division by zero, and overflow', () => {
  const largeCross = operate({ num: MAX_ABS, den: 3n }, { num: 3n, den: MAX_ABS }, 'mul');
  assert.notEqual(largeCross, null);
  if (largeCross) {
    assert.deepEqual(largeCross.result.reduced, { num: 1n, den: 1n });
  }

  const sameDenLarge = operate(
    { num: 1n, den: 999_999_999_999n },
    { num: 2n, den: 999_999_999_999n },
    'add',
  );
  assert.notEqual(sameDenLarge, null);
  if (sameDenLarge) {
    assert.deepEqual(sameDenLarge.result.reduced, { num: 1n, den: 333_333_333_333n });
  }

  assert.equal(operate({ num: 3n, den: 4n }, { num: 0n, den: 5n }, 'div'), null);
  assert.equal(operate({ num: 3n, den: 0n }, { num: 1n, den: 2n }, 'add'), null);
  assert.equal(
    operate({ num: 600_000_000_000n, den: 1n }, { num: 500_000_000_000n, den: 1n }, 'add'),
    null,
  );
  assert.equal(operate({ num: 1n, den: MAX_ABS }, { num: 1n, den: MAX_ABS - 1n }, 'add'), null);
});

test('parseBigIntInput and formatRatio6 validate and format edge cases', () => {
  assert.equal(parseBigIntInput(' 48 '), 48n);
  assert.equal(parseBigIntInput('-12'), -12n);
  assert.equal(parseBigIntInput('', true), 0n);
  assert.equal(parseBigIntInput('', false), null);
  assert.equal(parseBigIntInput('1.5'), null);
  assert.equal(parseBigIntInput('abc'), null);
  assert.equal(parseBigIntInput('1000000000001'), null);

  assert.equal(formatRatio6(3n, 4n), '0.75');
  assert.equal(formatRatio6(-3n, 4n), '-0.75');
  assert.equal(formatRatio6(3n, -4n, ','), '-0,75');
  assert.equal(formatRatio6(1n, 3n), '0.333333');
  assert.equal(formatRatio6(2n, 3n), '0.666667');
  assert.equal(formatRatio6(100n, 1n), '100');
  assert.equal(formatRatio6(-1n, MAX_ABS), '0');
  assert.equal(formatRatio6(1n, 0n), '0');
});

test('formatRatio6 stays exact for large quotients and rounds half away from zero', () => {
  assert.equal(formatRatio6(MAX_ABS * 100n, 7n), '14285714285714.285714');
  assert.equal(formatRatio6(1n, 2_000_000n), '0.000001');
  assert.equal(formatRatio6(-1n, 2_000_000n), '-0.000001');
  assert.equal(formatRatio6(1_999_999_999n, 2_000_000_000n), '1');
});

test('hasMisplacedSign rejects a negative fraction after a positive whole part', () => {
  assert.equal(hasMisplacedSign(2n, -1n, 3n), true);
  assert.equal(hasMisplacedSign(2n, 1n, -3n), true);
  assert.equal(hasMisplacedSign(2n, -1n, -3n), false);
  assert.equal(hasMisplacedSign(-2n, -1n, 3n), false);
  assert.equal(hasMisplacedSign(0n, -1n, 3n), false);
  assert.equal(hasMisplacedSign(2n, 0n, -3n), false);
});

test('parseBigIntInput reads the typographic minus sign from copied text', () => {
  assert.equal(parseBigIntInput('\u22123'), -3n);
  assert.equal(parseBigIntInput(' \u2212120 '), -120n);
  assert.equal(parseBigIntInput('\u2212'), null);
  assert.equal(parseBigIntInput('\u2212\u22123'), null);
  assert.equal(parseBigIntInput('1\u22123'), null);
});
