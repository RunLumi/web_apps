import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_EXPONENT,
  parseAndConvert,
} from '../src/apps/scientific-notation-converter/sci.ts';

test('converts default worked example 0.00450 accurately', () => {
  const res = parseAndConvert('0.00450');
  assert.notEqual(res, null);
  if (!res) return;

  assert.equal(res.normalizedInput, '0.00450');
  assert.equal(res.sign, '');
  assert.equal(res.mantissa, '4.50');
  assert.equal(res.exponent, -3);
  assert.equal(res.scientific, '4.50 × 10^-3');
  assert.equal(res.eNotation, '4.50e-3');
  assert.equal(res.engineering, '4.50 × 10^-3');
  assert.equal(res.decimal, '0.00450');
  assert.equal(res.sigFigs, 3);
  assert.equal(res.orderOfMagnitude, -3);
});

test('converts worked example 299792458 rounded to 3 sig figs', () => {
  const unrounded = parseAndConvert('299792458');
  assert.notEqual(unrounded, null);
  if (unrounded) {
    assert.equal(unrounded.sigFigs, 9);
    assert.equal(unrounded.scientific, '2.99792458 × 10^8');
    assert.equal(unrounded.engineering, '299.792458 × 10^6');
  }

  const rounded = parseAndConvert('299792458', 3);
  assert.notEqual(rounded, null);
  if (!rounded) return;
  assert.equal(rounded.mantissa, '3.00');
  assert.equal(rounded.exponent, 8);
  assert.equal(rounded.scientific, '3.00 × 10^8');
  assert.equal(rounded.eNotation, '3.00e8');
  assert.equal(rounded.engineering, '300 × 10^6');
  assert.equal(rounded.decimal, '300000000');
  assert.equal(rounded.sigFigs, 3);
  assert.equal(rounded.orderOfMagnitude, 8);
});

test('counts significant figures strictly per standard scientific rules', () => {
  assert.equal(parseAndConvert('0.0045')?.sigFigs, 2);
  assert.equal(parseAndConvert('1005')?.sigFigs, 4);
  assert.equal(parseAndConvert('0.00450')?.sigFigs, 3);
  assert.equal(parseAndConvert('120.0')?.sigFigs, 4);
  assert.equal(parseAndConvert('1200')?.sigFigs, 2);
  assert.equal(parseAndConvert('1200.')?.sigFigs, 4);
  assert.equal(parseAndConvert('4.50e3')?.sigFigs, 3);
  assert.equal(parseAndConvert('4.50 × 10^3')?.sigFigs, 3);
  assert.equal(parseAndConvert('400e3')?.sigFigs, 1);
  assert.equal(parseAndConvert('400.e3')?.sigFigs, 3);
});

test('parses comma-grouped decimals, E-notation, and x10^ notations', () => {
  const commaDec = parseAndConvert('1,250.5');
  assert.notEqual(commaDec, null);
  if (commaDec) {
    assert.equal(commaDec.normalizedInput, '1250.5');
    assert.equal(commaDec.scientific, '1.2505 × 10^3');
    assert.equal(commaDec.engineering, '1.2505 × 10^3');
    assert.equal(commaDec.decimal, '1250.5');
    assert.equal(commaDec.sigFigs, 5);
  }

  const negInt = parseAndConvert('-123400');
  assert.notEqual(negInt, null);
  if (negInt) {
    assert.equal(negInt.sign, '-');
    assert.equal(negInt.mantissa, '1.234');
    assert.equal(negInt.exponent, 5);
    assert.equal(negInt.scientific, '-1.234 × 10^5');
    assert.equal(negInt.engineering, '-123.4 × 10^3');
    assert.equal(negInt.decimal, '-123400');
    assert.equal(negInt.sigFigs, 4);
  }

  const avogadro = parseAndConvert('6.022e23');
  assert.notEqual(avogadro, null);
  if (avogadro) {
    assert.equal(avogadro.scientific, '6.022 × 10^23');
    assert.equal(avogadro.eNotation, '6.022e23');
    assert.equal(avogadro.engineering, '602.2 × 10^21');
    // |exp| > 20 falls back to eNotation for decimal
    assert.equal(avogadro.decimal, '6.022e23');
  }

  const negSci = parseAndConvert('-3.5E-4');
  assert.notEqual(negSci, null);
  if (negSci) {
    assert.equal(negSci.sign, '-');
    assert.equal(negSci.mantissa, '3.5');
    assert.equal(negSci.exponent, -4);
    assert.equal(negSci.scientific, '-3.5 × 10^-4');
    assert.equal(negSci.eNotation, '-3.5e-4');
    assert.equal(negSci.engineering, '-350 × 10^-6');
    assert.equal(negSci.decimal, '-0.00035');
  }

  const xPow = parseAndConvert('4.5 x 10^-3');
  assert.notEqual(xPow, null);
  if (xPow) {
    assert.equal(xPow.scientific, '4.5 × 10^-3');
    assert.equal(xPow.decimal, '0.0045');
  }

  const unicodeMinus = parseAndConvert('\u22124.5 × 10^3');
  assert.notEqual(unicodeMinus, null);
  if (unicodeMinus) {
    assert.equal(unicodeMinus.scientific, '-4.5 × 10^3');
    assert.equal(unicodeMinus.decimal, '-4500');
  }
});

test('rounds half-away-from-zero including carry overflow and padding', () => {
  // Carry past 9.99 -> 1.0 x 10^1
  const carry2 = parseAndConvert('9.99', 2);
  assert.notEqual(carry2, null);
  if (carry2) {
    assert.equal(carry2.mantissa, '1.0');
    assert.equal(carry2.exponent, 1);
    assert.equal(carry2.scientific, '1.0 × 10^1');
    assert.equal(carry2.decimal, '10');
    assert.equal(carry2.sigFigs, 2);
  }

  const carry1 = parseAndConvert('9.99', 1);
  assert.notEqual(carry1, null);
  if (carry1) {
    assert.equal(carry1.scientific, '1 × 10^1');
    assert.equal(carry1.decimal, '10');
  }

  // Half-away-from-zero on negative and positive values
  assert.equal(parseAndConvert('2.5', 1)?.scientific, '3 × 10^0');
  assert.equal(parseAndConvert('-2.5', 1)?.scientific, '-3 × 10^0');
  assert.equal(parseAndConvert('2.49', 1)?.scientific, '2 × 10^0');

  // Pad trailing zeros when targetSigFigs > original sigFigs
  const padded = parseAndConvert('4.5', 4);
  assert.notEqual(padded, null);
  if (padded) {
    assert.equal(padded.scientific, '4.500 × 10^0');
    assert.equal(padded.decimal, '4.500');
    assert.equal(padded.sigFigs, 4);
  }
});

test('handles zero, decimal boundary |exp| = 20 vs 21, and leading-dot inputs', () => {
  const zero = parseAndConvert('0');
  assert.notEqual(zero, null);
  if (zero) {
    assert.equal(zero.sign, '');
    assert.equal(zero.scientific, '0 × 10^0');
    assert.equal(zero.eNotation, '0e0');
    assert.equal(zero.engineering, '0 × 10^0');
    assert.equal(zero.decimal, '0');
    assert.equal(zero.sigFigs, 1);
    assert.equal(zero.orderOfMagnitude, 0);
  }

  const zeroRounded = parseAndConvert('-0.00', 3);
  assert.notEqual(zeroRounded, null);
  if (zeroRounded) {
    assert.equal(zeroRounded.sign, '');
    assert.equal(zeroRounded.scientific, '0.00 × 10^0');
    assert.equal(zeroRounded.decimal, '0.00');
    assert.equal(zeroRounded.sigFigs, 3);
  }

  const at20 = parseAndConvert('1.5e20');
  assert.equal(at20?.decimal, '150000000000000000000');

  const atNeg20 = parseAndConvert('1.5e-20');
  assert.equal(atNeg20?.decimal, '0.000000000000000000015');

  const at21 = parseAndConvert('1.5e21');
  assert.equal(at21?.decimal, '1.5e21');

  const leadingDot = parseAndConvert('.00450');
  assert.equal(leadingDot?.scientific, '4.50 × 10^-3');
  assert.equal(leadingDot?.sigFigs, 3);
});

test('reads a decimal comma as a decimal point and keeps comma thousands groups', () => {
  const comma = parseAndConvert('3,5e4');
  assert.notEqual(comma, null);
  if (comma) {
    assert.equal(comma.scientific, '3.5 × 10^4');
    assert.equal(comma.eNotation, '3.5e4');
    assert.equal(comma.decimal, '35000');
  }
  const small = parseAndConvert('0,001');
  assert.notEqual(small, null);
  if (small) {
    assert.equal(small.scientific, '1 × 10^-3');
    assert.equal(small.decimal, '0.001');
  }
  assert.equal(parseAndConvert('-2,5 × 10^-3')?.scientific, '-2.5 × 10^-3');
  assert.equal(parseAndConvert('12,3456', 3)?.scientific, '1.23 × 10^1');
  assert.equal(parseAndConvert('1,234')?.decimal, '1234');
  assert.equal(parseAndConvert('1,234,567')?.decimal, '1234567');
  // Failure paths: a second comma, a missing digit after the comma, or a missing integer part.
  assert.equal(parseAndConvert('1,5,5'), null);
  assert.equal(parseAndConvert('1,'), null);
  assert.equal(parseAndConvert(',5'), null);
});

test('rejects invalid inputs, bad targetSigFigs, and extreme exponents |exp| > 300', () => {
  assert.equal(parseAndConvert(''), null);
  assert.equal(parseAndConvert('   '), null);
  assert.equal(parseAndConvert('abc'), null);
  assert.equal(parseAndConvert('.'), null);
  assert.equal(parseAndConvert('1.2.3'), null);
  assert.equal(parseAndConvert('1,2,3'), null);
  assert.equal(parseAndConvert('1.5e'), null);
  assert.equal(parseAndConvert('e5'), null);
  assert.equal(parseAndConvert('NaN'), null);
  assert.equal(parseAndConvert('Infinity'), null);

  assert.equal(parseAndConvert(`1e${MAX_EXPONENT}`)?.exponent, 300);
  assert.equal(parseAndConvert(`1e-${MAX_EXPONENT}`)?.exponent, -300);
  assert.equal(parseAndConvert(`1e${MAX_EXPONENT + 1}`), null);
  assert.equal(parseAndConvert(`1e-${MAX_EXPONENT + 1}`), null);
  assert.equal(parseAndConvert('100e299'), null);
  assert.equal(parseAndConvert('0.01e-299'), null);
  assert.equal(parseAndConvert('9.99e300', 2), null);

  assert.equal(parseAndConvert('1.5', 0), null);
  assert.equal(parseAndConvert('1.5', 16), null);
  assert.equal(parseAndConvert('1.5', 2.5), null);
  assert.equal(parseAndConvert('1.5', Number.NaN), null);
});
