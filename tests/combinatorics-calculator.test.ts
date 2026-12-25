import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMBINATORICS_PRESETS,
  DEFAULT_N,
  DEFAULT_R,
  MAX_N,
  calculateCombinatorics,
  formatBigIntValue,
  formatExactBigInt,
  formatReciprocalPercent,
  formatScientificBigInt,
  localizeBigInt,
  localizeFormatted,
  nCrBigInt,
  parseAndValidateInputs,
  resultStatusLine,
} from '../src/apps/combinatorics-calculator/combinatorics.ts';

describe('combinatorics-calculator', () => {
  it('computes the default Poker Hand worked example (52, 5)', () => {
    assert.equal(DEFAULT_N, 52);
    assert.equal(DEFAULT_R, 5);

    const res = calculateCombinatorics(52, 5);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.value.combinations.raw, 2_598_960n);
    assert.equal(res.value.combinations.exact, '2,598,960');
    assert.equal(res.value.combinations.display, '2,598,960');
    assert.equal(res.value.combinations.isScientific, false);

    assert.equal(res.value.permutations.raw, 311_875_200n);
    assert.equal(res.value.permutations.exact, '311,875,200');

    assert.equal(res.value.combinationsWithRepetition.raw, 3_819_816n);
    assert.equal(res.value.combinationsWithRepetition.exact, '3,819,816');

    assert.equal(res.value.permutationsWithRepetition.raw, 380_204_032n);
    assert.equal(res.value.permutationsWithRepetition.exact, '380,204,032');

    // Fundamental identity: P(n, r) = C(n, r) * r!
    assert.equal(
      res.value.permutations.raw,
      res.value.combinations.raw * res.value.rFactorial.raw,
    );
    assert.equal(res.value.rFactorial.raw, 120n);
    assert.equal(res.value.nMinusR, 47);

    // Step-by-step breakdown check
    assert.equal(res.value.steps.combinations.numeratorExact, '311,875,200');
    assert.equal(res.value.steps.combinations.denominatorExact, '120');
    assert.equal(res.value.steps.combinations.resultDisplay, '2,598,960');
  });

  it('computes 6/49 Lottery (49, 6) accurately', () => {
    const res = calculateCombinatorics(49, 6);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.value.combinations.raw, 13_983_816n);
    assert.equal(res.value.combinations.exact, '13,983,816');
    assert.equal(res.value.permutations.raw, 10_068_347_520n);
    assert.equal(res.value.permutations.exact, '10,068,347,520');
  });

  it('computes Top 3 Podium (10, 3) and 4-Digit PIN (10, 4) presets', () => {
    assert.equal(COMBINATORICS_PRESETS.length, 4);

    const podium = calculateCombinatorics(10, 3);
    if (!podium.ok) assert.fail(podium.error);
    assert.equal(podium.value.combinations.raw, 120n);
    assert.equal(podium.value.permutations.raw, 720n);
    assert.equal(podium.value.combinationsWithRepetition.raw, 220n);
    assert.equal(podium.value.permutationsWithRepetition.raw, 1_000n);

    const pin = calculateCombinatorics(10, 4);
    if (!pin.ok) assert.fail(pin.error);
    assert.equal(pin.value.combinations.raw, 210n);
    assert.equal(pin.value.permutations.raw, 5_040n);
    assert.equal(pin.value.combinationsWithRepetition.raw, 715n);
    assert.equal(pin.value.permutationsWithRepetition.raw, 10_000n);
  });

  it('handles edge cases r = 0, r = n, and (0, 0)', () => {
    const zeroZero = calculateCombinatorics(0, 0);
    if (!zeroZero.ok) assert.fail(zeroZero.error);
    assert.equal(zeroZero.value.combinations.raw, 1n);
    assert.equal(zeroZero.value.permutations.raw, 1n);
    assert.equal(zeroZero.value.combinationsWithRepetition.raw, 1n);
    assert.equal(zeroZero.value.permutationsWithRepetition.raw, 1n);
    assert.equal(zeroZero.value.nFactorial.raw, 1n);
    assert.equal(zeroZero.value.combinations.oddsPercent, '100%');

    const rZero = calculateCombinatorics(10, 0);
    if (!rZero.ok) assert.fail(rZero.error);
    assert.equal(rZero.value.combinations.raw, 1n);
    assert.equal(rZero.value.permutations.raw, 1n);
    assert.equal(rZero.value.combinationsWithRepetition.raw, 1n);
    assert.equal(rZero.value.permutationsWithRepetition.raw, 1n);

    const rEqualN = calculateCombinatorics(10, 10);
    if (!rEqualN.ok) assert.fail(rEqualN.error);
    assert.equal(rEqualN.value.combinations.raw, 1n);
    assert.equal(rEqualN.value.permutations.raw, 3_628_800n);
    assert.equal(rEqualN.value.nFactorial.raw, 3_628_800n);
    assert.equal(rEqualN.value.combinationsWithRepetition.raw, nCrBigInt(19, 10));
    assert.equal(rEqualN.value.permutationsWithRepetition.raw, 10_000_000_000n);
  });

  it('maintains exact BigInt precision at n = 100 and n = 500', () => {
    const res100 = calculateCombinatorics(100, 50);
    if (!res100.ok) assert.fail(res100.error);

    const expected100Fact =
      93326215443944152681699238856266700490715968264381621468592963895217599993229915608941463976156518286253697920827223758251185210916864000000000000000000000000n;
    const expectedC100_50 =
      100891344545564193334812497256n;

    assert.equal(res100.value.nFactorial.raw, expected100Fact);
    assert.equal(res100.value.nFactorial.digits, 158);
    assert.equal(res100.value.nFactorial.isScientific, true);
    assert.equal(res100.value.nFactorial.scientific, '9.332622 × 10^157');

    assert.equal(res100.value.combinations.raw, expectedC100_50);
    assert.equal(res100.value.combinations.digits, 30);
    assert.equal(res100.value.combinations.isScientific, true);

    assert.equal(
      res100.value.permutations.raw,
      res100.value.combinations.raw * res100.value.rFactorial.raw,
    );

    const res500 = calculateCombinatorics(MAX_N, 250);
    if (!res500.ok) assert.fail(res500.error);
    assert.equal(res500.value.nFactorial.digits, 1135);
    assert.equal(res500.value.combinations.isScientific, true);
    assert.ok(res500.value.combinations.raw > 0n);
  });

  it('formats exact BigInts, scientific notation, and reciprocal percentages accurately', () => {
    assert.equal(formatExactBigInt(0n), '0');
    assert.equal(formatExactBigInt(999n), '999');
    assert.equal(formatExactBigInt(1_000_000_000_000_000n), '1,000,000,000,000,000');
    assert.equal(formatExactBigInt(-1234567n), '-1,234,567');

    const atThreshold = formatBigIntValue(10n ** 15n);
    assert.equal(atThreshold.isScientific, false);
    assert.equal(atThreshold.scientific, null);
    assert.equal(atThreshold.display, '1,000,000,000,000,000');

    const aboveThreshold = formatBigIntValue(10n ** 15n + 1n);
    assert.equal(aboveThreshold.isScientific, true);
    assert.equal(aboveThreshold.scientific, '1 × 10^15');

    // Rounding carry across exponent boundary
    assert.equal(formatScientificBigInt(9_999_999_999_999_999n, 6), '1 × 10^16');
    assert.equal(formatScientificBigInt(123_456_789_012_345_678n, 4), '1.2346 × 10^17');

    assert.equal(formatReciprocalPercent(1n), '100%');
    assert.equal(formatReciprocalPercent(2n), '50%');
    assert.equal(formatReciprocalPercent(4n), '25%');
    assert.equal(formatReciprocalPercent(2_598_960n), '3.8477 × 10^-5%');
    assert.equal(formatReciprocalPercent(13_983_816n), '7.1511 × 10^-6%');
  });

  it('rejects invalid inputs and out-of-bounds values', () => {
    const emptyN = parseAndValidateInputs('', '5');
    if (emptyN.ok) assert.fail('Expected error for empty n');
    assert.equal(emptyN.error, 'empty');
    assert.equal(emptyN.field, 'n');

    const decimalR = parseAndValidateInputs('10', '3.5');
    if (decimalR.ok) assert.fail('Expected error for decimal r');
    assert.equal(decimalR.error, 'not_integer');
    assert.equal(decimalR.field, 'r');

    const nonNumeric = parseAndValidateInputs('abc', '2');
    if (nonNumeric.ok) assert.fail('Expected error for non-numeric n');
    assert.equal(nonNumeric.error, 'invalid_number');
    assert.equal(nonNumeric.field, 'n');

    const negN = calculateCombinatorics(-1, 0);
    if (negN.ok) assert.fail('Expected error for negative n');
    assert.equal(negN.error, 'n_negative');
    assert.equal(negN.field, 'n');

    const overMax = calculateCombinatorics(501, 5);
    if (overMax.ok) assert.fail('Expected error for n > 500');
    assert.equal(overMax.error, 'n_too_large');
    assert.equal(overMax.field, 'n');

    const negR = calculateCombinatorics(10, -2);
    if (negR.ok) assert.fail('Expected error for negative r');
    assert.equal(negR.error, 'r_negative');
    assert.equal(negR.field, 'r');

    const rGreater = calculateCombinatorics(5, 6);
    if (rGreater.ok) assert.fail('Expected error for r > n');
    assert.equal(rGreater.error, 'r_greater_than_n');
    assert.equal(rGreater.field, 'r');

    const parsedGreater = parseAndValidateInputs('5', '6');
    if (parsedGreater.ok) assert.fail('Expected error for r > n via parser');
    assert.equal(parsedGreater.error, 'r_greater_than_n');
    assert.equal(parsedGreater.field, 'r');
  });
});

describe('locale digit grouping and decimal separators', () => {
  it('groups digits the way each locale does', () => {
    assert.equal(localizeBigInt(2_598_960n, 'en').exact, '2,598,960');
    assert.equal(localizeBigInt(2_598_960n, 'de').exact, '2.598.960');
    assert.equal(localizeBigInt(2_598_960n, 'ja').exact, '2,598,960');
    assert.equal(localizeBigInt(1000n, 'es-ES').exact, '1000');
    assert.equal(localizeBigInt(10_000n, 'es-ES').exact, '10.000');
  });

  it('uses the locale decimal separator in scientific notation', () => {
    const big = localizeBigInt(1_234_567_890_123_456_789n, 'de');
    assert.equal(big.display, '1,234568 × 10^18');
    assert.equal(big.exact, '1.234.567.890.123.456.789');
  });

  it('uses the locale decimal separator in the odds percentage', () => {
    const res = calculateCombinatorics(52, 5);
    assert.ok(res.ok);
    const en = localizeFormatted(res.value.combinations, 'en');
    const de = localizeFormatted(res.value.combinations, 'de');
    assert.equal(de.display, '2.598.960');
    assert.equal(de.oddsPercent, en.oddsPercent.replace('.', ','));
  });

  it('keeps the plain digits that Copy uses', () => {
    const res = calculateCombinatorics(52, 5);
    assert.ok(res.ok);
    assert.equal(res.value.combinations.raw.toString(), '2598960');
  });

  it('exposes the exact step values for localisation', () => {
    const res = calculateCombinatorics(52, 5);
    assert.ok(res.ok);
    assert.equal(res.value.steps.combinations.numeratorValue, 311_875_200n);
    assert.equal(res.value.steps.combinations.denominatorValue, 120n);
    assert.equal(res.value.steps.permutations.numeratorValue, 311_875_200n);
    assert.equal(res.value.steps.permutations.denominatorValue, null);
  });
});

describe('digit grouping in typed input', () => {
  it('accepts properly grouped digits', () => {
    for (const n of ['500', ' 500 ', '0']) assert.ok(parseAndValidateInputs(n, '0').ok, n);
    for (const n of ['1,000', '1_000', '1 000', '1\u00a0000', '1\u202f000']) {
      const res = parseAndValidateInputs(n, '0');
      assert.ok(!res.ok && res.error === 'n_too_large', n);
    }
  });

  it('does not read a decimal comma or a stray separator as a larger integer', () => {
    for (const n of ['3,5', '1,50', '0,500']) {
      const res = parseAndValidateInputs(n, '2');
      assert.ok(!res.ok && res.error === 'not_integer' && res.field === 'n', n);
    }
    for (const r of ['1 2', '1_2', '1,2,3']) {
      const res = parseAndValidateInputs('100', r);
      assert.ok(!res.ok && res.field === 'r', r);
    }
  });
});

describe('result status line', () => {
  it('states C(n, r) and P(n, r) with locale grouping', () => {
    const res = calculateCombinatorics(52, 5);
    assert.ok(res.ok);
    assert.equal(resultStatusLine(res.value, 'en'), 'C(52, 5) = 2,598,960 · P(52, 5) = 311,875,200');
    assert.equal(resultStatusLine(res.value, 'de'), 'C(52, 5) = 2.598.960 · P(52, 5) = 311.875.200');
  });

  it('stays short for the largest input', () => {
    const res = calculateCombinatorics(MAX_N, MAX_N);
    assert.ok(res.ok);
    assert.match(
      resultStatusLine(res.value, 'en'),
      /^C\(500, 500\) = 1 · P\(500, 500\) = 1\.\d+ × 10\^1134$/,
    );
  });
});
