import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import type { FloatFormatId } from '../src/apps/ieee754-float-visualizer/ieee754.ts';
import {
  FORMATS,
  MAX_INPUT_LENGTH,
  convertFormatBits,
  decodeBits,
  flipBit,
  getPresetInput,
  parseAndDecode,
} from '../src/apps/ieee754-float-visualizer/ieee754.ts';

function float32HexFromJs(n: number): string {
  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  view.setFloat32(0, n, false);
  return '0x' + view.getUint32(0, false).toString(16).padStart(8, '0');
}

function float64HexFromJs(n: number): string {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setFloat64(0, n, false);
  return '0x' + view.getBigUint64(0, false).toString(16).padStart(16, '0');
}

describe('ieee754-float-visualizer', () => {
  it('matches the worked example for 0.1 in binary32', () => {
    const res = parseAndDecode('binary32', 'decimal', '0.1');
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.hexPrefixed, '0x3dcccccd');
    assert.equal(res.data.signBit, 0);
    assert.equal(res.data.exponentBinary, '01111011');
    assert.equal(res.data.exponentBits, 123);
    assert.equal(res.data.unbiasedExponent, -4);
    assert.equal(res.data.mantissaBinary, '10011001100110011001101');
    assert.equal(res.data.mantissaHex, '0x4ccccd');
    assert.equal(res.data.classification, 'normal');
    assert.equal(res.data.exactDecimal, '0.100000001490116119384765625');
    assert.equal(res.data.exactError, '+0.000000001490116119384765625');
    assert.equal(res.data.isExactMatch, false);
    assert.equal(res.data.ulpExp2, -27);
    assert.equal(res.data.ulpExact, '0.000000007450580596923828125');
    assert.deepEqual(res.data.bytesHex, ['3d', 'cc', 'cc', 'cd']);
  });

  it('encodes binary32 values identically to DataView.setFloat32', () => {
    const samples: readonly string[] = [
      '0',
      '-0',
      '1.0',
      '-1.5',
      '0.1',
      '0.2',
      '3.14159265',
      '-123.456',
      '1.23e-38',
      '1e-40',
      '1e-45',
      '1e50',
      '-1e50',
      '1e-60',
      '-1e-60',
      'Infinity',
      '-Infinity',
    ];
    for (const s of samples) {
      const res = parseAndDecode('binary32', 'decimal', s);
      if (!res.ok) assert.fail(`${s}: ${res.error}`);
      assert.equal(res.data.hexPrefixed, float32HexFromJs(Number(s)), `mismatch for ${s}`);
    }
  });

  it('encodes binary64 values identically to DataView.setFloat64', () => {
    const samples: readonly string[] = [
      '0',
      '-0',
      '1.0',
      '0.1',
      '0.2',
      '0.30000000000000004',
      '3.141592653589793',
      '1.23e-308',
      '1e-310',
      '5e-324',
      '1.7976931348623157e308',
      '1e309',
      '-1e309',
      '-1e-400',
      'Infinity',
      '-Infinity',
    ];
    for (const s of samples) {
      const res = parseAndDecode('binary64', 'decimal', s);
      if (!res.ok) assert.fail(`${s}: ${res.error}`);
      assert.equal(res.data.hexPrefixed, float64HexFromJs(Number(s)), `mismatch for ${s}`);
    }

    const res01 = parseAndDecode('binary64', 'decimal', '0.1');
    if (!res01.ok) assert.fail(res01.error);
    assert.equal(
      res01.data.exactDecimal,
      '0.1000000000000000055511151231257827021181583404541015625',
    );
  });

  it('encodes and decodes binary16 including ties-to-even, subnormals, and specials', () => {
    const one = parseAndDecode('binary16', 'decimal', '1.0');
    if (!one.ok) assert.fail(one.error);
    assert.equal(one.data.hexPrefixed, '0x3c00');
    assert.equal(one.data.exactError, '0');
    assert.equal(one.data.isExactMatch, true);

    const ptOne = parseAndDecode('binary16', 'decimal', '0.1');
    if (!ptOne.ok) assert.fail(ptOne.error);
    assert.equal(ptOne.data.hexPrefixed, '0x2e66');
    assert.equal(ptOne.data.exactDecimal, '0.0999755859375');

    const negZero = parseAndDecode('binary16', 'decimal', '-0');
    if (!negZero.ok) assert.fail(negZero.error);
    assert.equal(negZero.data.hexPrefixed, '0x8000');
    assert.equal(negZero.data.classification, 'zero');
    assert.equal(negZero.data.isNegativeZero, true);

    const maxNormal = parseAndDecode('binary16', 'hex', '0x7bff');
    if (!maxNormal.ok) assert.fail(maxNormal.error);
    assert.equal(maxNormal.data.exactDecimal, '65504');
    assert.equal(maxNormal.data.classification, 'normal');

    const minSub = parseAndDecode('binary16', 'hex', '0x0001');
    if (!minSub.ok) assert.fail(minSub.error);
    assert.equal(minSub.data.classification, 'subnormal');
    assert.equal(minSub.data.ulpExp2, -24);
    assert.equal(minSub.data.exactDecimal, '0.000000059604644775390625');

    // Halfway between 1.0 (0x3c00, even) and 1 + 2^-10 (0x3c01, odd) rounds to even 0x3c00
    const tieEven = parseAndDecode('binary16', 'decimal', '1.00048828125');
    if (!tieEven.ok) assert.fail(tieEven.error);
    assert.equal(tieEven.data.hexPrefixed, '0x3c00');

    // Halfway between 1 + 2^-10 (0x3c01, odd) and 1 + 2*2^-10 (0x3c02, even) rounds up to 0x3c02
    const tieOdd = parseAndDecode('binary16', 'decimal', '1.00146484375');
    if (!tieOdd.ok) assert.fail(tieOdd.error);
    assert.equal(tieOdd.data.hexPrefixed, '0x3c02');

    // Overflow threshold for binary16 is 65520 -> +Infinity
    const overflow = parseAndDecode('binary16', 'decimal', '65520');
    if (!overflow.ok) assert.fail(overflow.error);
    assert.equal(overflow.data.hexPrefixed, '0x7c00');
    assert.equal(overflow.data.classification, 'infinity');
  });

  it('handles hex and binary input modes with prefixes, separators, and NaN kinds', () => {
    const hexRes = parseAndDecode('binary32', 'hex', '0x3D_CC_CC_CD');
    if (!hexRes.ok) assert.fail(hexRes.error);
    assert.equal(hexRes.data.exactDecimal, '0.100000001490116119384765625');
    assert.equal(hexRes.data.exactError, null);

    const shortHex = parseAndDecode('binary16', 'hex', '3c00');
    if (!shortHex.ok) assert.fail(shortHex.error);
    assert.equal(shortHex.data.exactDecimal, '1');

    const binRes = parseAndDecode('binary32', 'binary', '0b0_01111111_00000000000000000000000');
    if (!binRes.ok) assert.fail(binRes.error);
    assert.equal(binRes.data.exactDecimal, '1');
    assert.equal(binRes.data.hexPrefixed, '0x3f800000');

    const qnan = parseAndDecode('binary32', 'decimal', 'NaN');
    if (!qnan.ok) assert.fail(qnan.error);
    assert.equal(qnan.data.classification, 'nan');
    assert.equal(qnan.data.isQuietNaN, true);
    assert.equal(qnan.data.hexPrefixed, '0x7fc00000');

    const snan = parseAndDecode('binary32', 'hex', '0x7f800001');
    if (!snan.ok) assert.fail(snan.error);
    assert.equal(snan.data.classification, 'nan');
    assert.equal(snan.data.isQuietNaN, false);
  });

  it('flips individual bits accurately and handles out-of-bounds indices safely', () => {
    const oneBits = 0x3f800000n;
    const negOneBits = flipBit('binary32', oneBits, 0);
    assert.equal(negOneBits, 0xbf800000n);
    assert.equal(decodeBits('binary32', negOneBits).exactDecimal, '-1');

    const minSubBits = flipBit('binary32', 0n, 31);
    assert.equal(minSubBits, 1n);
    assert.equal(decodeBits('binary32', minSubBits).classification, 'subnormal');

    const infBits = 0x7f800000n;
    const nanBits = flipBit('binary32', infBits, 9);
    assert.equal(decodeBits('binary32', nanBits).classification, 'nan');
    assert.equal(decodeBits('binary32', nanBits).isQuietNaN, true);

    assert.equal(flipBit('binary32', oneBits, -1), oneBits);
    assert.equal(flipBit('binary32', oneBits, 32), oneBits);
  });

  it('computes presets and cross-format conversions correctly', () => {
    const pSum64 = getPresetInput('binary64', 'pointOnePlusTwo');
    const sum64 = parseAndDecode('binary64', pSum64.mode, pSum64.value);
    if (!sum64.ok) assert.fail(sum64.error);
    assert.equal(sum64.data.hexPrefixed, '0x3fd3333333333334');

    const pSum32 = getPresetInput('binary32', 'pointOnePlusTwo');
    const sum32 = parseAndDecode('binary32', pSum32.mode, pSum32.value);
    if (!sum32.ok) assert.fail(sum32.error);
    assert.equal(sum32.data.hexPrefixed, '0x3e99999a');

    const pSum16 = getPresetInput('binary16', 'pointOnePlusTwo');
    const sum16 = parseAndDecode('binary16', pSum16.mode, pSum16.value);
    if (!sum16.ok) assert.fail(sum16.error);
    assert.equal(sum16.data.classification, 'normal');

    const pMax32 = getPresetInput('binary32', 'maxNormal');
    assert.equal(pMax32.value, FORMATS.binary32.maxNormalHex);

    const pMin64 = getPresetInput('binary64', 'minSubnormal');
    assert.equal(pMin64.value, FORMATS.binary64.minSubnormalHex);

    const conv = convertFormatBits('binary32', 'binary16', 0x3dcccccdn);
    assert.equal(conv.mode, 'hex');
    assert.equal(conv.value, '0x2e66');

    const convNan = convertFormatBits('binary64', 'binary16', 0x7ff8000000000000n);
    assert.equal(convNan.value, '0x7e00');

    const convNegZero = convertFormatBits('binary32', 'binary64', 0x80000000n);
    assert.equal(convNegZero.value, '-0');
  });

  it('guards against invalid inputs and extreme decimal exponents', () => {
    const empty = parseAndDecode('binary32', 'decimal', '   ');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty');

    const tooLong = parseAndDecode('binary32', 'decimal', '1'.repeat(MAX_INPUT_LENGTH + 1));
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.equal(tooLong.error, 'tooLong');

    const badDec = parseAndDecode('binary32', 'decimal', '1.2.3');
    assert.equal(badDec.ok, false);
    if (!badDec.ok) assert.equal(badDec.error, 'invalidDecimal');

    const commaDec = parseAndDecode('binary32', 'decimal', '0,1');
    assert.equal(commaDec.ok, false);
    if (!commaDec.ok) assert.equal(commaDec.error, 'invalidDecimal');

    const badHex = parseAndDecode('binary32', 'hex', '0xZZ');
    assert.equal(badHex.ok, false);
    if (!badHex.ok) assert.equal(badHex.error, 'invalidHex');

    const wideHex = parseAndDecode('binary16', 'hex', '0x12345');
    assert.equal(wideHex.ok, false);
    if (!wideHex.ok) assert.equal(wideHex.error, 'hexTooWide');

    const badBin = parseAndDecode('binary16', 'binary', '0b10102');
    assert.equal(badBin.ok, false);
    if (!badBin.ok) assert.equal(badBin.error, 'invalidBinary');

    const wideBin = parseAndDecode('binary16', 'binary', '1'.repeat(17));
    assert.equal(wideBin.ok, false);
    if (!wideBin.ok) assert.equal(wideBin.error, 'binaryTooWide');

    const huge = parseAndDecode('binary64', 'decimal', '1e999999');
    if (!huge.ok) assert.fail(huge.error);
    assert.equal(huge.data.classification, 'infinity');
    assert.equal(huge.data.signBit, 0);

    const negTiny = parseAndDecode('binary64', 'decimal', '-1e-999999');
    if (!negTiny.ok) assert.fail(negTiny.error);
    assert.equal(negTiny.data.classification, 'zero');
    assert.equal(negTiny.data.isNegativeZero, true);

    const zeroExp = parseAndDecode('binary64', 'decimal', '0.000e999999');
    if (!zeroExp.ok) assert.fail(zeroExp.error);
    assert.equal(zeroExp.data.classification, 'zero');
    assert.equal(zeroExp.data.isNegativeZero, false);
  });

  it('keeps the value when a hex or binary input switches to decimal mode', () => {
    // App.tsx switches a hex or binary input to decimal by reusing shortDecimal, so that text must
    // decode back to the same bits in the same format.
    const samples: readonly { id: FloatFormatId; bits: bigint }[] = [
      { id: 'binary64', bits: 0x3fd3333333333334n }, // 0.30000000000000004
      { id: 'binary64', bits: 0x400921fb54442d18n }, // Math.PI
      { id: 'binary64', bits: 0x3fd5555555555555n }, // 1/3, nearest binary64
      { id: 'binary64', bits: 0xc00921fb54442d18n }, // -Math.PI
      { id: 'binary64', bits: 0x3fb999999999999an }, // 0.1
      { id: 'binary32', bits: 0x3dcccccdn }, // 0.1
      { id: 'binary32', bits: 0x40490fdbn }, // Math.fround(Math.PI)
      { id: 'binary16', bits: 0x2e66n }, // 0.1
      { id: 'binary64', bits: 0xfff8000000000000n }, // -NaN
      { id: 'binary32', bits: 0xffc00000n }, // -NaN
      { id: 'binary16', bits: 0xfe00n }, // -NaN
    ];
    for (const { id, bits } of samples) {
      const decoded = decodeBits(id, bits);
      const back = parseAndDecode(id, 'decimal', decoded.shortDecimal);
      if (!back.ok) assert.fail(`${id} ${decoded.shortDecimal}: ${back.error}`);
      assert.equal(
        back.data.bits,
        bits,
        `${id} ${decoded.hexPrefixed} becomes ${decoded.shortDecimal} and then a different value`,
      );
    }
  });

  it('shows the mantissa fraction with its leading 0. in the breakdown table', () => {
    const app = fs.readFileSync(
      new URL('../src/apps/ieee754-float-visualizer/App.tsx', import.meta.url),
      'utf8',
    );
    const fractions = [...app.matchAll(/\.replace\('\{frac\}',\s*([^\n]*)/g)].map((m) => m[1]);
    assert.equal(fractions.length, 2);
    for (const fraction of fractions) assert.ok(fraction.startsWith("'0.' + "), fraction);
  });
});
