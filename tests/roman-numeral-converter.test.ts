import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OVERLINE_CHAR,
  REFERENCE_SYMBOLS,
  STANDARD_MAX,
  VINCULUM_MAX,
  arabicToRoman,
  calculateRoman,
  formatRomanDate,
  isCanonicalRoman,
  parseArabicInput,
  parseRoman,
} from '../src/apps/roman-numeral-converter/roman.ts';

test('worked example: 1994, IIII, 2026-12-20, and XIV + XXIX', () => {
  const conv = arabicToRoman(1994, 'standard');
  if (!conv.ok) assert.fail(conv.error);
  assert.equal(conv.data.roman, 'MCMXCIV');
  assert.equal(conv.data.hasVinculum, false);
  assert.deepEqual(
    conv.data.steps.map((s) => ({ symbol: s.symbol, value: s.value, total: s.runningTotal, kind: s.kind })),
    [
      { symbol: 'M', value: 1000, total: 1000, kind: 'additive' },
      { symbol: 'CM', value: 900, total: 1900, kind: 'subtractive' },
      { symbol: 'XC', value: 90, total: 1990, kind: 'subtractive' },
      { symbol: 'IV', value: 4, total: 1994, kind: 'subtractive' },
    ],
  );

  const lenientFour = parseRoman('IIII', 'lenient', 'standard');
  if (!lenientFour.ok) assert.fail(lenientFour.error);
  assert.equal(lenientFour.data.arabic, 4);
  assert.equal(lenientFour.data.canonical, 'IV');
  assert.equal(lenientFour.data.isCanonical, false);
  assert.ok(lenientFour.data.notes.some((n) => n.code === 'clock-four'));

  const dmy = formatRomanDate('2026-12-20', 'DMY', ' · ');
  if (!dmy.ok) assert.fail(dmy.error);
  assert.equal(dmy.data.formatted, 'XX · XII · MMXXVI');

  const mdy = formatRomanDate('2026-12-20', 'MDY', ' · ');
  if (!mdy.ok) assert.fail(mdy.error);
  assert.equal(mdy.data.formatted, 'XII · XX · MMXXVI');

  const sum = calculateRoman('XIV', '+', 'XXIX');
  if (!sum.ok) assert.fail(sum.error);
  assert.equal(sum.data.leftArabic, 14);
  assert.equal(sum.data.rightArabic, 29);
  assert.equal(sum.data.resultArabic, 43);
  assert.equal(sum.data.resultRoman, 'XLIII');
  assert.equal(sum.data.expressionRoman, 'XIV + XXIX = XLIII');
});

test('exhaustive round-trip for ALL 1..3999 integers', () => {
  for (let n = 1; n <= STANDARD_MAX; n += 1) {
    const encoded = arabicToRoman(n, 'standard');
    if (!encoded.ok) assert.fail(`encode ${n}: ${encoded.error}`);

    assert.equal(isCanonicalRoman(encoded.data.roman, 'standard'), true, `canonical ${n} -> ${encoded.data.roman}`);

    const decoded = parseRoman(encoded.data.roman, 'strict', 'standard');
    if (!decoded.ok) assert.fail(`decode ${n} (${encoded.data.roman}): ${decoded.error}`);

    assert.equal(decoded.data.arabic, n);
    assert.equal(decoded.data.canonical, encoded.data.roman);
    assert.equal(decoded.data.isCanonical, true);

    const stepSum = encoded.data.steps.reduce((acc, s) => acc + s.value, 0);
    assert.equal(stepSum, n, `step sum mismatch for ${n}`);
    assert.equal(encoded.data.steps[encoded.data.steps.length - 1].runningTotal, n);
  }
});

test('strict mode rejects non-canonical forms IIII, VV, LL, DD, IC, VX, VIIII, XXXX', () => {
  const invalidForms: [string, string][] = [
    ['IIII', 'IV'],
    ['VV', 'X'],
    ['LL', 'C'],
    ['DD', 'M'],
    ['IC', 'XCIX'],
    ['VX', 'V'],
    ['VIIII', 'IX'],
    ['XXXX', 'XL'],
    ['IM', 'CMXCIX'],
    ['IL', 'XLIX'],
  ];

  for (const [input, expectedCanonical] of invalidForms) {
    assert.equal(isCanonicalRoman(input, 'standard'), false, `should not be canonical: ${input}`);

    const strictRes = parseRoman(input, 'strict', 'standard');
    assert.equal(strictRes.ok, false, `strict should reject: ${input}`);
    if (!strictRes.ok) {
      assert.equal(strictRes.error, 'non-canonical');
      assert.equal(strictRes.detail, expectedCanonical);
    }

    const lenientRes = parseRoman(input, 'lenient', 'standard');
    if (!lenientRes.ok) assert.fail(`lenient should accept ${input}: ${lenientRes.error}`);
    assert.equal(lenientRes.data.canonical, expectedCanonical);
    assert.equal(lenientRes.data.isCanonical, false);
  }
});

test('lenient mode handles lowercase and composite non-canonical rewrites', () => {
  const lower = parseRoman('mmxxvi', 'strict', 'standard');
  if (!lower.ok) assert.fail(lower.error);
  assert.equal(lower.data.arabic, 2026);
  assert.equal(lower.data.canonical, 'MMXXVI');
  assert.equal(lower.data.isCanonical, true);
  assert.ok(lower.data.notes.some((n) => n.code === 'lowercase-input'));

  const mim = parseRoman('MIM', 'lenient', 'standard');
  if (!mim.ok) assert.fail(mim.error);
  assert.equal(mim.data.arabic, 1999);
  assert.equal(mim.data.canonical, 'MCMXCIX');

  const repeatedFive = parseRoman('VV', 'lenient', 'standard');
  if (!repeatedFive.ok) assert.fail(repeatedFive.error);
  assert.equal(repeatedFive.data.arabic, 10);
  assert.ok(repeatedFive.data.notes.some((n) => n.code === 'repeated-five'));

  const shortcut = parseRoman('IC', 'lenient', 'standard');
  if (!shortcut.ok) assert.fail(shortcut.error);
  assert.equal(shortcut.data.arabic, 99);
  assert.ok(shortcut.data.notes.some((n) => n.code === 'subtractive-shortcut'));
});

test('vinculum mode encodes, decodes, and validates 4000..3999999', () => {
  const values = [4000, 4001, 4520, 5000, 9000, 10_000, 42_500, 100_000, 500_000, 999_999, 1_000_000, 1_234_567, 2_026_000, VINCULUM_MAX];

  for (const n of values) {
    const enc = arabicToRoman(n, 'vinculum');
    if (!enc.ok) assert.fail(`vinculum encode ${n}: ${enc.error}`);
    assert.equal(enc.data.hasVinculum, true);
    assert.ok(enc.data.roman.includes(OVERLINE_CHAR));

    const decUnicode = parseRoman(enc.data.roman, 'strict', 'vinculum');
    if (!decUnicode.ok) assert.fail(`vinculum unicode decode ${n}: ${decUnicode.error}`);
    assert.equal(decUnicode.data.arabic, n);

    const decAscii = parseRoman(enc.data.romanAscii, 'strict', 'vinculum');
    if (!decAscii.ok) assert.fail(`vinculum ascii decode ${n} (${enc.data.romanAscii}): ${decAscii.error}`);
    assert.equal(decAscii.data.arabic, n);
  }

  // Specific spot checks
  const v4000 = arabicToRoman(4000, 'vinculum');
  if (!v4000.ok) assert.fail(v4000.error);
  assert.equal(v4000.data.roman, `I${OVERLINE_CHAR}V${OVERLINE_CHAR}`);
  assert.equal(v4000.data.romanAscii, '(IV)');

  const v4520 = parseRoman('(IV)DXX', 'strict', 'vinculum');
  if (!v4520.ok) assert.fail(v4520.error);
  assert.equal(v4520.data.arabic, 4520);
  assert.equal(v4520.data.canonicalAscii, '(IV)DXX');

  // Strict rejects vinculum used for small numbers (< 4000)
  const smallVinc = parseRoman('(II)', 'strict', 'vinculum');
  assert.equal(smallVinc.ok, false);
  if (!smallVinc.ok) {
    assert.equal(smallVinc.error, 'non-canonical');
    assert.equal(smallVinc.detail, 'MM');
  }

  // Standard rejects >= 4000
  const stdTooBig = arabicToRoman(4000, 'standard');
  assert.equal(stdTooBig.ok, false);
  if (!stdTooBig.ok) assert.equal(stdTooBig.error, 'out-of-range-standard');

  const stdAsciiTooBig = parseRoman('(IV)', 'strict', 'standard');
  assert.equal(stdAsciiTooBig.ok, false);
  if (!stdAsciiTooBig.ok) assert.equal(stdAsciiTooBig.error, 'out-of-range-standard');

  // Above max rejected even in vinculum
  const aboveMax = arabicToRoman(VINCULUM_MAX + 1, 'vinculum');
  assert.equal(aboveMax.ok, false);
  if (!aboveMax.ok) assert.equal(aboveMax.error, 'out-of-range-vinculum');
});

test('date converter validates real calendar dates and orders', () => {
  const leap = formatRomanDate('2024-02-29', 'YMD', '-');
  if (!leap.ok) assert.fail(leap.error);
  assert.equal(leap.data.formatted, 'MMXXIV-II-XXIX');

  const nonLeap = formatRomanDate('2026-02-29', 'DMY', '.');
  assert.equal(nonLeap.ok, false);
  if (!nonLeap.ok) assert.equal(nonLeap.error, 'invalid-date');

  const badMonth = formatRomanDate('2026-13-01', 'DMY', '.');
  assert.equal(badMonth.ok, false);
  if (!badMonth.ok) assert.equal(badMonth.error, 'invalid-date');

  const badYear = formatRomanDate('4000-01-01', 'DMY', '.', 'standard');
  assert.equal(badYear.ok, false);
  if (!badYear.ok) assert.equal(badYear.error, 'out-of-range-standard');
});

test('arithmetic calculator handles +, -, *, /, remainder, and zero quotient', () => {
  const sub = calculateRoman('XLIII', '-', 'XIV');
  if (!sub.ok) assert.fail(sub.error);
  assert.equal(sub.data.resultArabic, 29);
  assert.equal(sub.data.resultRoman, 'XXIX');

  const mul = calculateRoman('XII', '*', 'XII');
  if (!mul.ok) assert.fail(mul.error);
  assert.equal(mul.data.resultArabic, 144);
  assert.equal(mul.data.resultRoman, 'CXLIV');

  const div = calculateRoman('XXIII', '/', 'V');
  if (!div.ok) assert.fail(div.error);
  assert.equal(div.data.resultArabic, 4);
  assert.equal(div.data.resultRoman, 'IV');
  assert.equal(div.data.remainderArabic, 3);
  assert.equal(div.data.remainderRoman, 'III');
  assert.equal(div.data.expressionRoman, 'XXIII ÷ V = IV (R III)');

  const zeroQ = calculateRoman('V', '/', 'X');
  if (!zeroQ.ok) assert.fail(zeroQ.error);
  assert.equal(zeroQ.data.isZeroQuotient, true);
  assert.equal(zeroQ.data.resultArabic, 0);
  assert.equal(zeroQ.data.remainderArabic, 5);
  assert.equal(zeroQ.data.remainderRoman, 'V');

  const subZero = calculateRoman('X', '-', 'X');
  assert.equal(subZero.ok, false);
  if (!subZero.ok) assert.equal(subZero.error, 'zero');

  const subNeg = calculateRoman('V', '-', 'X');
  assert.equal(subNeg.ok, false);
  if (!subNeg.ok) assert.equal(subNeg.error, 'negative');

  const overflow = calculateRoman('MM', '+', 'MM', 'standard');
  assert.equal(overflow.ok, false);
  if (!overflow.ok) assert.equal(overflow.error, 'out-of-range-standard');

  const vincAdd = calculateRoman('MM', '+', 'MM', 'vinculum');
  if (!vincAdd.ok) assert.fail(vincAdd.error);
  assert.equal(vincAdd.data.resultArabic, 4000);
  assert.equal(vincAdd.data.resultAscii, '(IV)');
});

test('bounds and input validation error codes', () => {
  const zero = parseArabicInput('0');
  assert.equal(zero.ok, false);
  if (!zero.ok) assert.equal(zero.error, 'zero');

  const neg = parseArabicInput('-42');
  assert.equal(neg.ok, false);
  if (!neg.ok) assert.equal(neg.error, 'negative');

  const dec = parseArabicInput('12.5');
  assert.equal(dec.ok, false);
  if (!dec.ok) assert.equal(dec.error, 'not-integer');

  const empty = parseArabicInput('   ');
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'empty');

  const badRoman = parseRoman('XIVZ');
  assert.equal(badRoman.ok, false);
  if (!badRoman.ok) {
    assert.equal(badRoman.error, 'invalid-chars');
    assert.equal(badRoman.detail, 'Z');
  }

  const unclosedParens = parseRoman('(IV', 'strict', 'vinculum');
  assert.equal(unclosedParens.ok, false);
  if (!unclosedParens.ok) assert.equal(unclosedParens.error, 'invalid-syntax');

  const groupedArabic = parseArabicInput('1,994');
  if (!groupedArabic.ok) assert.fail(groupedArabic.error);
  assert.equal(groupedArabic.data.roman, 'MCMXCIV');

  assert.equal(REFERENCE_SYMBOLS.length, 13);
});
