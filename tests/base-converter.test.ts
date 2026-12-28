import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_BITS,
  MAX_INPUT_LENGTH,
  MAX_MAGNITUDE,
  computeAsciiPreview,
  computeTwosComplement,
  convertBase,
  formatError,
  getAllowedDigits,
} from '../src/apps/base-converter/base.ts';

describe('base-converter', () => {
  it('converts worked example decimal 255 accurately', () => {
    const res = convertBase('255', 10);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.value, 255n);
    assert.equal(res.data.isNegative, false);
    assert.equal(res.data.inputBase, 10);
    assert.equal(res.data.detectedBase, null);
    assert.equal(res.data.bitLength, 8);
    assert.equal(res.data.binary, '1111 1111');
    assert.equal(res.data.binaryRaw, '11111111');
    assert.equal(res.data.octal, '377');
    assert.equal(res.data.decimal, '255');
    assert.equal(res.data.hex, 'FF');
    assert.equal(res.data.ascii, null);

    const bits8 = res.data.twosComplement.find((e) => e.bits === 8);
    assert.ok(bits8);
    assert.equal(bits8.fits, true);
    assert.equal(bits8.fitsUnsigned, true);
    assert.equal(bits8.fitsSigned, false);
    assert.equal(bits8.unsignedDecimal, '255');
    assert.equal(bits8.signedDecimal, '-1');
    assert.equal(bits8.binary, '11111111');
    assert.equal(bits8.hexPrefixed, '0xFF');
  });

  it('strips 0x, 0b, 0o prefixes and underscore/space separators', () => {
    const hexRes = convertBase('0xff', 16);
    if (!hexRes.ok) assert.fail(hexRes.error);
    assert.equal(hexRes.data.value, 255n);
    assert.equal(hexRes.data.detectedBase, null);

    const binRes = convertBase('0b1010_1010', 2);
    if (!binRes.ok) assert.fail(binRes.error);
    assert.equal(binRes.data.value, 170n);
    assert.equal(binRes.data.hex, 'AA');
    assert.equal(binRes.data.binary, '1010 1010');

    const octRes = convertBase(' 0o 3_77 ', 8);
    if (!octRes.ok) assert.fail(octRes.error);
    assert.equal(octRes.data.value, 255n);
    assert.equal(octRes.data.decimal, '255');

    // Auto-detection when pasted into decimal input
    const autoHex = convertBase('0xff', 10);
    if (!autoHex.ok) assert.fail(autoHex.error);
    assert.equal(autoHex.data.value, 255n);
    assert.equal(autoHex.data.inputBase, 16);
    assert.equal(autoHex.data.detectedBase, 16);

    const autoBin = convertBase('0b1010_1010', 10);
    if (!autoBin.ok) assert.fail(autoBin.error);
    assert.equal(autoBin.data.value, 170n);
    assert.equal(autoBin.data.detectedBase, 2);

    const autoOct = convertBase('0o377', 10);
    if (!autoOct.ok) assert.fail(autoOct.error);
    assert.equal(autoOct.data.value, 255n);
    assert.equal(autoOct.data.detectedBase, 8);
  });

  it('handles negative numbers and normalizes -0 to 0', () => {
    const negHex = convertBase('-0xff', 16);
    if (!negHex.ok) assert.fail(negHex.error);
    assert.equal(negHex.data.value, -255n);
    assert.equal(negHex.data.isNegative, true);
    assert.equal(negHex.data.decimal, '-255');
    assert.equal(negHex.data.hex, '-FF');
    assert.equal(negHex.data.binary, '-1111 1111');

    const negZero = convertBase('-0', 10);
    if (!negZero.ok) assert.fail(negZero.error);
    assert.equal(negZero.data.value, 0n);
    assert.equal(negZero.data.isNegative, false);
    assert.equal(negZero.data.decimal, '0');
    assert.equal(negZero.data.bitLength, 1);
  });

  it('computes exact two’s complement bit patterns across widths', () => {
    const res = convertBase('-1', 10);
    if (!res.ok) assert.fail(res.error);

    const bits8 = res.data.twosComplement[0];
    assert.equal(bits8.bits, 8);
    assert.equal(bits8.fits, true);
    assert.equal(bits8.fitsSigned, true);
    assert.equal(bits8.fitsUnsigned, false);
    assert.equal(bits8.binary, '11111111');
    assert.equal(bits8.binaryGrouped, '1111 1111');
    assert.equal(bits8.hexPrefixed, '0xFF');
    assert.equal(bits8.unsignedDecimal, '255');
    assert.equal(bits8.signedDecimal, '-1');

    const bits16 = res.data.twosComplement[1];
    assert.equal(bits16.hexPrefixed, '0xFFFF');
    assert.equal(bits16.unsignedDecimal, '65535');

    const bits32 = res.data.twosComplement[2];
    assert.equal(bits32.hexPrefixed, '0xFFFFFFFF');

    const bits64 = res.data.twosComplement[3];
    assert.equal(bits64.hexPrefixed, '0xFFFFFFFFFFFFFFFF');
    assert.equal(bits64.unsignedDecimal, '18446744073709551615');

    // Overflow checks for 65535 (fits 16-bit unsigned, overflows 8-bit)
    const max16 = computeTwosComplement(65535n, 8);
    assert.equal(max16.fits, false);
    const max16Fit = computeTwosComplement(65535n, 16);
    assert.equal(max16Fit.fits, true);
    assert.equal(max16Fit.fitsUnsigned, true);
    assert.equal(max16Fit.fitsSigned, false);

    // INT32 max
    const int32 = computeTwosComplement(2147483647n, 32);
    assert.equal(int32.fitsSigned, true);
    assert.equal(int32.hexPrefixed, '0x7FFFFFFF');
  });

  it('supports custom base 36 without treating 0x as a hex prefix', () => {
    const res = convertBase('Z', 36, { customBase: 36, uppercase: true });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.value, 35n);
    assert.equal(res.data.customBase, 36);
    assert.equal(res.data.custom, 'Z');

    const lower = convertBase('lumi', 36, { customBase: 36, uppercase: false, groupDigits: false });
    if (!lower.ok) assert.fail(lower.error);
    assert.equal(lower.data.custom, 'lumi');
    assert.equal(lower.data.hex, lower.data.value.toString(16));

    // In base 36, '0xff' is a valid literal: 33 * 36^2 + 15 * 36 + 15
    const b36Literal = convertBase('0xff', 36);
    if (!b36Literal.ok) assert.fail(b36Literal.error);
    assert.equal(b36Literal.data.detectedBase, null);
    assert.equal(b36Literal.data.value, BigInt(33 * 36 * 36 + 15 * 36 + 15));
    assert.equal(getAllowedDigits(36).length, 36);
  });

  it('handles huge BigInt values beyond Number.MAX_SAFE_INTEGER with exact precision', () => {
    const hugeDec = '340282366920938463463374607431768211455'; // 2^128 - 1
    const res = convertBase(hugeDec, 10, { groupDigits: false });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.value, (1n << 128n) - 1n);
    assert.equal(res.data.hexRaw, 'F'.repeat(32));
    assert.equal(res.data.bitLength, 128);
    assert.equal(res.data.twosComplement.every((e) => !e.fits), true);

    // 256-bit exact check
    const max256 = (1n << 256n) - 1n;
    const res256 = convertBase('0x' + 'f'.repeat(64), 16, { groupDigits: false });
    if (!res256.ok) assert.fail(res256.error);
    assert.equal(res256.data.value, max256);
    assert.equal(res256.data.decimalRaw, max256.toString(10));

    // Exact MAX_BITS boundary
    const boundary = convertBase(MAX_MAGNITUDE.toString(16), 16);
    if (!boundary.ok) assert.fail(boundary.error);
    assert.equal(boundary.data.bitLength, MAX_BITS);
  });

  it('supports formatting options and decimal comma stripping', () => {
    const grouped = convertBase('2,147,483,647', 10, { groupDigits: true, uppercase: true });
    if (!grouped.ok) assert.fail(grouped.error);
    assert.equal(grouped.data.decimal, '2,147,483,647');
    assert.equal(grouped.data.hex, '7FFF FFFF');

    const ungrouped = convertBase('65535', 10, { groupDigits: false, uppercase: false });
    if (!ungrouped.ok) assert.fail(ungrouped.error);
    assert.equal(ungrouped.data.binary, '1111111111111111');
    assert.equal(ungrouped.data.decimal, '65535');
    assert.equal(ungrouped.data.hex, 'ffff');
  });

  it('previews printable ASCII characters only in range 32-126', () => {
    const star = computeAsciiPreview(42n);
    assert.ok(star);
    assert.equal(star.char, '*');
    assert.equal(star.isSpace, false);
    assert.equal(star.codePoint, 'U+002A');
    assert.equal(star.utf8Hex, '0x2A');

    const space = computeAsciiPreview(32n);
    assert.ok(space);
    assert.equal(space.isSpace, true);

    assert.equal(computeAsciiPreview(31n), null);
    assert.equal(computeAsciiPreview(127n), null);
    assert.equal(computeAsciiPreview(-65n), null);
  });

  it('rejects invalid digits, bases, empty input, and out-of-bounds values', () => {
    const badBin = convertBase('102', 2);
    assert.equal(badBin.ok, false);
    if (!badBin.ok) assert.equal(badBin.error, 'invalidDigit');

    const badOct = convertBase('89', 8);
    assert.equal(badOct.ok, false);
    if (!badOct.ok) assert.equal(badOct.error, 'invalidDigit');

    const badDec = convertBase('12A', 10);
    assert.equal(badDec.ok, false);
    if (!badDec.ok) assert.equal(badDec.error, 'invalidDigit');

    const badHex = convertBase('1G', 16);
    assert.equal(badHex.ok, false);
    if (!badHex.ok) assert.equal(badHex.error, 'invalidDigit');

    const empty = convertBase('   _  ', 10);
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty');

    const prefixOnly = convertBase('0x', 16);
    assert.equal(prefixOnly.ok, false);
    if (!prefixOnly.ok) assert.equal(prefixOnly.error, 'empty');

    const signOnly = convertBase('-', 10);
    assert.equal(signOnly.ok, false);
    if (!signOnly.ok) assert.equal(signOnly.error, 'empty');

    const badBase = convertBase('10', 1);
    assert.equal(badBase.ok, false);
    if (!badBase.ok) assert.equal(badBase.error, 'invalidBase');

    const badCustomBase = convertBase('10', 10, { customBase: 37 });
    assert.equal(badCustomBase.ok, false);
    if (!badCustomBase.ok) assert.equal(badCustomBase.error, 'invalidBase');

    const tooLong = convertBase('1'.repeat(MAX_INPUT_LENGTH + 1), 2);
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.equal(tooLong.error, 'tooLong');

    const tooLarge = convertBase((MAX_MAGNITUDE + 1n).toString(16), 16);
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) assert.equal(tooLarge.error, 'tooLarge');
  });

  it('builds the invalid-digit message from the localized template', () => {
    const ui = {
      errorInvalidDigit: 'Chữ số không hợp lệ: {detail}.',
      invalidDigitDetail: '{digit} (hệ {base})',
    };
    const message = (input: string, base: number) => {
      const res = convertBase(input, base);
      if (res.ok) assert.fail('expected an error');
      return formatError(ui, res);
    };
    assert.equal(message('102', 2), 'Chữ số không hợp lệ: 2 (hệ 2).');
    // A detected prefix reports the detected base, not the selected one.
    assert.equal(message('0b12', 10), 'Chữ số không hợp lệ: 2 (hệ 2).');
    // A typed "$" must be shown as typed.
    assert.equal(message('1$', 10), 'Chữ số không hợp lệ: $ (hệ 10).');
  });

  it('reports an astral character whole in the invalid-digit detail', () => {
    const res = convertBase('1😀', 10);
    if (res.ok) assert.fail('expected an error');
    assert.equal(res.error, 'invalidDigit');
    assert.equal(res.detail, '😀');
    assert.equal(res.base, 10);
  });
});
