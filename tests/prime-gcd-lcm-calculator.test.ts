import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {
  MAX_DISPLAY_DIVISORS,
  MAX_FACTORIZE,
  bigIntGcd,
  bigIntLcm,
  calculateGcdLcm,
  computeEuclideanSteps,
  factorizeInteger,
  formatBigInt,
  parseFactorizeInput,
  parseGcdLcmInput,
} from '../src/apps/prime-gcd-lcm-calculator/primes.ts';

test('factorizes worked example 360 accurately', () => {
  const res = factorizeInteger(360n);
  if (!res.ok) assert.fail(res.error);

  const v = res.value;
  assert.equal(v.isPrime, false);
  assert.equal(v.exponential, '2³ × 3² × 5');
  assert.equal(v.caret, '2^3 × 3^2 × 5');
  assert.equal(v.expanded, '2 × 2 × 2 × 3 × 3 × 5');
  assert.equal(v.divisorCount, 24n);
  assert.equal(v.divisors.length, 24);
  assert.equal(v.divisorsTruncated, false);
  assert.deepEqual(v.divisors, [
    1n, 2n, 3n, 4n, 5n, 6n, 8n, 9n, 10n, 12n, 15n, 18n,
    20n, 24n, 30n, 36n, 40n, 45n, 60n, 72n, 90n, 120n, 180n, 360n,
  ]);
  assert.equal(v.sumOfDivisors, 1170n);
  assert.equal(v.properDivisorSum, 810n);
  assert.equal(v.eulerTotient, 96n);
  assert.equal(v.aliquotType, 'abundant');

  const ladderProduct = v.divisionSteps.reduce((acc, step) => acc * step.divisor, 1n);
  assert.equal(ladderProduct, 360n);
  assert.equal(v.divisionSteps.at(-1)?.quotient, 1n);
});

test('identifies perfect number 28', () => {
  const res = factorizeInteger(28n);
  if (!res.ok) assert.fail(res.error);

  const v = res.value;
  assert.equal(v.isPrime, false);
  assert.equal(v.exponential, '2² × 7');
  assert.equal(v.divisorCount, 6n);
  assert.deepEqual(v.divisors, [1n, 2n, 4n, 7n, 14n, 28n]);
  assert.equal(v.sumOfDivisors, 56n);
  assert.equal(v.properDivisorSum, 28n);
  assert.equal(v.eulerTotient, 12n);
  assert.equal(v.aliquotType, 'perfect');

  const ladderProduct = v.divisionSteps.reduce((acc, step) => acc * step.divisor, 1n);
  assert.equal(ladderProduct, 28n);
});

test('identifies prime number 97', () => {
  const res = factorizeInteger(97n);
  if (!res.ok) assert.fail(res.error);

  const v = res.value;
  assert.equal(v.isPrime, true);
  assert.equal(v.exponential, '97');
  assert.equal(v.caret, '97');
  assert.equal(v.expanded, '97');
  assert.equal(v.divisorCount, 2n);
  assert.deepEqual(v.divisors, [1n, 97n]);
  assert.equal(v.sumOfDivisors, 98n);
  assert.equal(v.properDivisorSum, 1n);
  assert.equal(v.eulerTotient, 96n);
  assert.equal(v.aliquotType, 'deficient');
  assert.equal(v.divisionSteps.length, 1);
  assert.equal(v.divisionSteps[0].divisor, 97n);
  assert.equal(v.divisionSteps[0].quotient, 1n);
});

test('factorizes 2026 accurately', () => {
  const res = factorizeInteger(2026n);
  if (!res.ok) assert.fail(res.error);

  const v = res.value;
  assert.equal(v.isPrime, false);
  assert.equal(v.exponential, '2 × 1013');
  assert.equal(v.caret, '2 × 1013');
  assert.equal(v.divisorCount, 4n);
  assert.deepEqual(v.divisors, [1n, 2n, 1013n, 2026n]);
  assert.equal(v.sumOfDivisors, 3042n);
  assert.equal(v.properDivisorSum, 1016n);
  assert.equal(v.eulerTotient, 1012n);
  assert.equal(v.aliquotType, 'deficient');

  const ladderProduct = v.divisionSteps.reduce((acc, step) => acc * step.divisor, 1n);
  assert.equal(ladderProduct, 2026n);
});

test('computes GCD and LCM for worked example 12, 18, 24', () => {
  const parsed = parseGcdLcmInput('12, 18, 24');
  if (!parsed.ok) assert.fail(parsed.error);

  const res = calculateGcdLcm(parsed.value);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.gcd, 6n);
  assert.equal(res.value.lcm, 72n);
  assert.equal(res.value.isCoprime, false);
  assert.equal(res.value.factorGcdExpression, '2 × 3');
  assert.equal(res.value.factorLcmExpression, '2³ × 3²');
  assert.equal(res.value.items.length, 3);
  assert.equal(res.value.euclideanStages.length, 2);
  assert.equal(res.value.euclideanStages[0].gcd, 6n);
  assert.equal(res.value.euclideanStages[0].lcm, 36n);
  assert.equal(res.value.euclideanStages[1].gcd, 6n);
  assert.equal(res.value.euclideanStages[1].lcm, 72n);
});

test('detects coprime integers and handles Euclidean steps for pairs', () => {
  const parsed = parseGcdLcmInput('35\n64');
  if (!parsed.ok) assert.fail(parsed.error);

  const res = calculateGcdLcm(parsed.value);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.gcd, 1n);
  assert.equal(res.value.lcm, 2240n);
  assert.equal(res.value.isCoprime, true);
  assert.equal(res.value.factorGcdExpression, '1');
  assert.equal(res.value.euclideanStages.length, 1);

  const steps = computeEuclideanSteps(35n, 64n);
  assert.equal(steps.at(-1)?.remainder, 0n);
  assert.equal(steps.at(-1)?.b, 1n);
});

test('handles boundary values and divisor truncation', () => {
  // Minimum valid factorize value
  const minRes = factorizeInteger(2n);
  if (!minRes.ok) assert.fail(minRes.error);
  assert.equal(minRes.value.isPrime, true);
  assert.equal(minRes.value.eulerTotient, 1n);

  // Maximum valid factorize value (10^12 = 2^12 * 5^12 -> 169 divisors)
  const maxRes = factorizeInteger(MAX_FACTORIZE);
  if (!maxRes.ok) assert.fail(maxRes.error);
  assert.equal(maxRes.value.exponential, '2¹² × 5¹²');
  assert.equal(maxRes.value.divisorCount, 169n);
  assert.equal(maxRes.value.divisorsTruncated, false);

  // Number with > 200 divisors (720720 has 240 divisors)
  const manyRes = factorizeInteger(720720n);
  if (!manyRes.ok) assert.fail(manyRes.error);
  assert.equal(manyRes.value.divisorCount, 240n);
  assert.equal(manyRes.value.divisorsTruncated, true);
  assert.equal(manyRes.value.divisors.length, MAX_DISPLAY_DIVISORS);

  // Exact BigInt GCD/LCM above 10^12
  const bigA = 1_000_000_000_000_000_000n; // 10^18
  const bigB = 1_500_000_000_000_000_000n; // 1.5 * 10^18
  assert.equal(bigIntGcd(bigA, bigB), 500_000_000_000_000_000n);
  assert.equal(bigIntLcm(bigA, bigB), 3_000_000_000_000_000_000n);

  const bigList = calculateGcdLcm([bigA, bigB]);
  if (!bigList.ok) assert.fail(bigList.error);
  assert.equal(bigList.value.items[0].tooLargeToFactor, true);
  assert.equal(bigList.value.factorGcdExpression, null);
  assert.equal(formatBigInt('en', bigList.value.gcd), '500,000,000,000,000,000');

  // Comma-grouped single integer parsing
  const grouped = parseFactorizeInput('1,000,000');
  if (!grouped.ok) assert.fail(grouped.error);
  assert.equal(grouped.value, 1_000_000n);
});

test('handles unit 1 inside GCD/LCM list', () => {
  const res = calculateGcdLcm([1n, 15n, 25n]);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.value.gcd, 1n);
  assert.equal(res.value.lcm, 75n);
  assert.equal(res.value.isCoprime, true);
  assert.equal(res.value.items[0].isOne, true);
});

test('rejects invalid, zero, and out-of-bounds inputs', () => {
  const emptySingle = parseFactorizeInput('   ');
  assert.equal(emptySingle.ok, false);
  if (!emptySingle.ok) assert.equal(emptySingle.error, 'empty');

  const decimalSingle = parseFactorizeInput('12.5');
  assert.equal(decimalSingle.ok, false);
  if (!decimalSingle.ok) assert.equal(decimalSingle.error, 'invalid_integer');

  const negSingle = parseFactorizeInput('-36');
  assert.equal(negSingle.ok, false);
  if (!negSingle.ok) assert.equal(negSingle.error, 'invalid_integer');

  const zeroSingle = parseFactorizeInput('0');
  assert.equal(zeroSingle.ok, false);
  if (!zeroSingle.ok) assert.equal(zeroSingle.error, 'too_small');

  const oneSingle = parseFactorizeInput('1');
  assert.equal(oneSingle.ok, false);
  if (!oneSingle.ok) assert.equal(oneSingle.error, 'too_small');

  const overSingle = parseFactorizeInput('1000000000001');
  assert.equal(overSingle.ok, false);
  if (!overSingle.ok) assert.equal(overSingle.error, 'too_large');

  const emptyList = parseGcdLcmInput('');
  assert.equal(emptyList.ok, false);
  if (!emptyList.ok) assert.equal(emptyList.error, 'empty');

  const oneNum = parseGcdLcmInput('12');
  assert.equal(oneNum.ok, false);
  if (!oneNum.ok) assert.equal(oneNum.error, 'too_few_numbers');

  const withZero = parseGcdLcmInput('12, 0, 18');
  assert.equal(withZero.ok, false);
  if (!withZero.ok) assert.equal(withZero.error, 'zero_not_allowed');

  const withAlpha = parseGcdLcmInput('12, abc, 18');
  assert.equal(withAlpha.ok, false);
  if (!withAlpha.ok) assert.equal(withAlpha.error, 'invalid_token');

  const tooMany = parseGcdLcmInput(Array.from({ length: 21 }, (_, i) => String(i + 1)).join(', '));
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.error, 'too_many_numbers');

  const overVal = parseGcdLcmInput('12, ' + '9'.repeat(31));
  assert.equal(overVal.ok, false);
  if (!overVal.ok) assert.equal(overVal.error, 'value_too_large');
});

test('accepts ideographic and full-width list separators', () => {
  const parsed = parseGcdLcmInput('12\u300118\uFF0C24\uFF1B30');
  if (!parsed.ok) assert.fail(parsed.error);
  assert.deepEqual(parsed.value, [12n, 18n, 24n, 30n]);

  const bad = parseGcdLcmInput('12\u3001abc');
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.detail, 'abc');
});

test('bounds huge tokens and shortens the echoed detail', () => {
  const limit = `1${'0'.repeat(30)}`;
  const atLimit = parseGcdLcmInput(`000${limit}, 2`);
  if (!atLimit.ok) assert.fail(atLimit.error);
  assert.equal(atLimit.value[0], 10n ** 30n);

  for (const [token, error] of [
    ['9'.repeat(5000), 'value_too_large'],
    ['x'.repeat(5000), 'invalid_token'],
    ['0'.repeat(5000), 'zero_not_allowed'],
  ]) {
    const res = parseGcdLcmInput(`12 ${token}`);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error, error);
      assert.equal(res.detail, `${token.slice(0, 40)}\u2026`);
    }
  }

  const single = parseFactorizeInput('9'.repeat(5000));
  assert.equal(single.ok, false);
  if (!single.ok) assert.equal(single.error, 'too_large');
});

test('the echoed detail never ends in half of a surrogate pair', () => {
  const token = `${'x'.repeat(39)}\u{1F600}`;
  const res = parseGcdLcmInput(`12 ${token}`);
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.detail, `${'x'.repeat(39)}\u2026`);
});

test('Euclidean stage results use the localized GCD and LCM abbreviations', () => {
  const read = (file: string) =>
    fs.readFileSync(new URL(`../src/apps/prime-gcd-lcm-calculator/${file}`, import.meta.url), 'utf8');
  const app = read('App.tsx');
  assert.match(app, /\{ui\.gcdShort\} = /);
  assert.match(app, /\{ui\.lcmShort\} =/);
  assert.doesNotMatch(app, /GCD = \{|LCM =\{/);

  const vi = JSON.parse(read('locales/vi.json')) as { ui: Record<string, string> };
  assert.equal(vi.ui.gcdShort, '\u01AFCLN');
  assert.equal(vi.ui.lcmShort, 'BCNN');
});

test('accepts full-width digits from Japanese and Chinese input methods', () => {
  const single = parseFactorizeInput('\uFF13\uFF16\uFF10');
  if (!single.ok) assert.fail(single.error);
  assert.equal(single.value, 360n);

  const grouped = parseFactorizeInput('\uFF11\uFF0C\uFF10\uFF10\uFF10');
  if (!grouped.ok) assert.fail(grouped.error);
  assert.equal(grouped.value, 1000n);

  const list = parseGcdLcmInput('\uFF11\uFF12\uFF0C\uFF11\uFF18\u3000\uFF12\uFF14');
  if (!list.ok) assert.fail(list.error);
  assert.deepEqual(list.value, [12n, 18n, 24n]);

  // Superscripts are not digits: 10\u00B2 must not be read as 102.
  const superscript = parseFactorizeInput('10\u00B2');
  assert.equal(superscript.ok, false);
});

test('announces each result to screen readers through a live region', () => {
  const app = fs.readFileSync(
    new URL('../src/apps/prime-gcd-lcm-calculator/App.tsx', import.meta.url),
    'utf8',
  );
  assert.match(app, /<p className="tw:sr-only" role="status">/);
});

test('groups digits the way each locale reads them', () => {
  for (const [id, code] of [
    ['de', 'de'],
    ['fr', 'fr'],
    ['es-es', 'es-ES'],
  ] as const) {
    for (const value of [1170n, 1_000_000_000_000n, 10n ** 30n + 1n]) {
      assert.equal(formatBigInt(id, value), new Intl.NumberFormat(code).format(value), id);
    }
  }
  assert.equal(formatBigInt('de', 10n ** 30n + 1n), '1.000.000.000.000.000.000.000.000.000.001');
  assert.equal(formatBigInt('en', 1170n), '1,170');
});

test('reads back a grouped integer in the single-number field, but not a decimal', () => {
  for (const [input, value] of [
    ['1,170', 1170n],
    ['1.170', 1170n],
    ['1\u202F170', 1170n],
    ['1\u00A0170', 1170n],
    ['1 170', 1170n],
    ['12.345', 12345n],
    ['1.000.000.000.000', MAX_FACTORIZE],
  ] as const) {
    const res = parseFactorizeInput(input);
    if (!res.ok) assert.fail(`${input} ${res.error}`);
    assert.equal(res.value, value, input);
  }
  for (const input of ['1.5', '12.5', '0.500', '1.00', '1,000.000', '1 17', '1.170,5']) {
    const res = parseFactorizeInput(input);
    assert.equal(res.ok, false, input);
    if (!res.ok) assert.equal(res.error, 'invalid_integer', input);
  }
});
