import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  MAX_INPUT_LENGTH,
  calculateBitwise,
  computeBitwiseOp,
  countLeadingZeros,
  countPopcount,
  countTrailingZeros,
  formatOperandForInput,
  localizeErrorDetail,
  parseOperand,
  parseShiftAmount,
  toggleBit,
  type BitWidth,
} from '../src/apps/bitwise-operator-calculator/bitwise.ts';

test('worked example: 8-bit unsigned 170 AND 204 = 136 (0x88)', () => {
  const res = calculateBitwise({
    inputA: '170',
    inputB: '204',
    baseA: 10,
    baseB: 10,
    shiftInput: '1',
    bits: 8,
    signedness: 'unsigned',
    operator: 'AND',
  });

  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.operandA.hexPrefixed, '0xAA');
  assert.equal(res.data.operandA.binary, '10101010');
  assert.equal(res.data.operandB.hexPrefixed, '0xCC');
  assert.equal(res.data.operandB.binary, '11001100');

  assert.equal(res.data.result.decimalUnsigned, '136');
  assert.equal(res.data.result.decimalSigned, '-120');
  assert.equal(res.data.result.decimalDisplay, '136');
  assert.equal(res.data.result.hexPrefixed, '0x88');
  assert.equal(res.data.result.binary, '10001000');
  assert.equal(res.data.result.binaryGrouped, '1000 1000');
  assert.equal(res.data.result.octalPrefixed, '0o210');

  assert.equal(res.data.properties.popcount, 2);
  assert.equal(res.data.properties.leadingZeros, 0);
  assert.equal(res.data.properties.trailingZeros, 3);
  assert.equal(res.data.properties.highestSetBit, 7);
  assert.equal(res.data.properties.lowestSetBit, 3);
  assert.equal(res.data.properties.isPowerOfTwo, false);
  assert.equal(res.data.properties.isEven, true);
  assert.equal(res.data.properties.bitMaskMatchesA, false);
});

test('all 12 bitwise operators produce exact 8-bit results', () => {
  const a = 0xaan; // 10101010 (170)
  const b = 0xccn; // 11001100 (204)

  assert.equal(computeBitwiseOp(a, b, 'AND', 8), 0x88n);
  assert.equal(computeBitwiseOp(a, b, 'OR', 8), 0xeen);
  assert.equal(computeBitwiseOp(a, b, 'XOR', 8), 0x66n);
  assert.equal(computeBitwiseOp(a, b, 'NAND', 8), 0x77n);
  assert.equal(computeBitwiseOp(a, b, 'NOR', 8), 0x11n);
  assert.equal(computeBitwiseOp(a, b, 'XNOR', 8), 0x99n);
  assert.equal(computeBitwiseOp(a, b, 'NOT', 8), 0x55n);
  assert.equal(computeBitwiseOp(a, 0n, 'SHL', 8, 1), 0x54n);
  assert.equal(computeBitwiseOp(a, 0n, 'LSHR', 8, 1), 0x55n);
  assert.equal(computeBitwiseOp(a, 0n, 'ASHR', 8, 1), 0xd5n);
  assert.equal(computeBitwiseOp(0x81n, 0n, 'ROL', 8, 1), 0x03n);
  assert.equal(computeBitwiseOp(0x81n, 0n, 'ROR', 8, 1), 0xc0n);
});

test('logical vs arithmetic right shift differs on negative MSB-set value', () => {
  const lshr = calculateBitwise({
    inputA: '0x88',
    inputB: '0',
    baseA: 16,
    baseB: 16,
    shiftInput: '1',
    bits: 8,
    signedness: 'signed',
    operator: 'LSHR',
  });
  if (!lshr.ok) assert.fail(lshr.error);
  assert.equal(lshr.data.result.hexPrefixed, '0x44');
  assert.equal(lshr.data.result.decimalDisplay, '68');

  const ashr = calculateBitwise({
    inputA: '0x88',
    inputB: '0',
    baseA: 16,
    baseB: 16,
    shiftInput: '1',
    bits: 8,
    signedness: 'signed',
    operator: 'ASHR',
  });
  if (!ashr.ok) assert.fail(ashr.error);
  assert.equal(ashr.data.result.hexPrefixed, '0xC4');
  assert.equal(ashr.data.result.decimalDisplay, '-60');
});

test('shift and rotate boundary amounts (0 and full width)', () => {
  assert.equal(computeBitwiseOp(0x81n, 0n, 'SHL', 8, 0), 0x81n);
  assert.equal(computeBitwiseOp(0x81n, 0n, 'SHL', 8, 8), 0n);
  assert.equal(computeBitwiseOp(0x81n, 0n, 'LSHR', 8, 8), 0n);
  assert.equal(computeBitwiseOp(0x81n, 0n, 'ASHR', 8, 8), 0xffn);
  assert.equal(computeBitwiseOp(0x7fn, 0n, 'ASHR', 8, 8), 0n);
  assert.equal(computeBitwiseOp(0x81n, 0n, 'ROL', 8, 8), 0x81n);
  assert.equal(computeBitwiseOp(0x81n, 0n, 'ROR', 8, 8), 0x81n);
});

test('64-bit exact BigInt arithmetic beyond Number.MAX_SAFE_INTEGER', () => {
  const res = calculateBitwise({
    inputA: '0xFFFF_FFFF_FFFF_FF00',
    inputB: '0x0000_0000_0000_00FF',
    baseA: 16,
    baseB: 16,
    shiftInput: '0',
    bits: 64,
    signedness: 'unsigned',
    operator: 'OR',
  });

  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.result.hexPrefixed, '0xFFFFFFFFFFFFFFFF');
  assert.equal(res.data.result.decimalUnsigned, '18446744073709551615');
  assert.equal(res.data.result.decimalSigned, '-1');
  assert.equal(res.data.properties.popcount, 64);
  assert.equal(res.data.properties.leadingZeros, 0);
  assert.equal(res.data.properties.trailingZeros, 0);
});

test('prefix auto-detection and underscore/space stripping', () => {
  const binRes = parseOperand('0b1010_1100', 10, 8, 'unsigned');
  if (!binRes.ok) assert.fail(binRes.error);
  assert.equal(binRes.unsigned, 172n);
  assert.equal(binRes.detectedBase, 2);

  const hexRes = parseOperand(' 0x A_F ', 10, 8, 'unsigned');
  if (!hexRes.ok) assert.fail(hexRes.error);
  assert.equal(hexRes.unsigned, 0xafn);
  assert.equal(hexRes.detectedBase, 16);

  const octRes = parseOperand('0o755', 10, 16, 'unsigned');
  if (!octRes.ok) assert.fail(octRes.error);
  assert.equal(octRes.unsigned, 493n);
  assert.equal(octRes.detectedBase, 8);
});

test('signed decimal parsing accepts full two’s complement range including min/max', () => {
  const min8 = parseOperand('-128', 10, 8, 'signed');
  if (!min8.ok) assert.fail(min8.error);
  assert.equal(min8.raw, 128n);
  assert.equal(min8.signed, -128n);

  const max8 = parseOperand('127', 10, 8, 'signed');
  if (!max8.ok) assert.fail(max8.error);
  assert.equal(max8.raw, 127n);
  assert.equal(max8.signed, 127n);

  const negOne64 = parseOperand('-1', 10, 64, 'signed');
  if (!negOne64.ok) assert.fail(negOne64.error);
  assert.equal(negOne64.raw, 0xffffffffffffffffn);
  assert.equal(negOne64.signed, -1n);

  // Unsigned hex bit pattern accepted even in signed mode
  const ffSigned = parseOperand('0xFF', 16, 8, 'signed');
  if (!ffSigned.ok) assert.fail(ffSigned.error);
  assert.equal(ffSigned.raw, 255n);
  assert.equal(ffSigned.signed, -1n);
});

test('presets verify permissions, RGB extract, even/odd, and power-of-two', () => {
  const perms = calculateBitwise({
    inputA: '0o755',
    inputB: '0o077',
    baseA: 8,
    baseB: 8,
    shiftInput: '1',
    bits: 16,
    signedness: 'unsigned',
    operator: 'AND',
  });
  if (!perms.ok) assert.fail(perms.error);
  assert.equal(perms.data.result.octalPrefixed, '0o55');
  assert.equal(perms.data.result.decimalUnsigned, '45');

  const rgb = calculateBitwise({
    inputA: '0xFF8A3D',
    inputB: '0x00FF00',
    baseA: 16,
    baseB: 16,
    shiftInput: '8',
    bits: 32,
    signedness: 'unsigned',
    operator: 'AND',
  });
  if (!rgb.ok) assert.fail(rgb.error);
  assert.equal(rgb.data.result.hexPrefixed, '0x00008A00');
  assert.equal(rgb.data.result.decimalUnsigned, '35328');

  const evenCheck = calculateBitwise({
    inputA: '42',
    inputB: '1',
    baseA: 10,
    baseB: 10,
    shiftInput: '1',
    bits: 8,
    signedness: 'unsigned',
    operator: 'AND',
  });
  if (!evenCheck.ok) assert.fail(evenCheck.error);
  assert.equal(evenCheck.data.result.decimalUnsigned, '0');
  assert.equal(evenCheck.data.properties.isZero, true);
  assert.equal(evenCheck.data.properties.isEven, true);

  const pow2 = calculateBitwise({
    inputA: '64',
    inputB: '63',
    baseA: 10,
    baseB: 10,
    shiftInput: '1',
    bits: 8,
    signedness: 'unsigned',
    operator: 'AND',
  });
  if (!pow2.ok) assert.fail(pow2.error);
  assert.equal(pow2.data.result.decimalUnsigned, '0');
});

test('zero properties, popcount, leading/trailing zeros, and bit toggle', () => {
  assert.equal(countPopcount(0n, 8), 0);
  assert.equal(countLeadingZeros(0n, 8), 8);
  assert.equal(countTrailingZeros(0n, 8), 8);
  assert.equal(countPopcount(0b00001000n, 8), 1);
  assert.equal(countLeadingZeros(0b00001000n, 8), 4);
  assert.equal(countTrailingZeros(0b00001000n, 8), 3);

  assert.equal(toggleBit(0b10101010n, 0, 8), 0b10101011n);
  assert.equal(toggleBit(0b10101010n, 7, 8), 0b00101010n);
  assert.equal(toggleBit(0b10101010n, 8, 8), 0b10101010n); // out-of-range index ignored

  assert.equal(formatOperandForInput(170n, 8, 16, 'unsigned'), '0xAA');
  assert.equal(formatOperandForInput(170n, 8, 2, 'unsigned'), '0b10101010');
  assert.equal(formatOperandForInput(136n, 8, 10, 'signed'), '-120');
});

test('comparison table includes all major operations simultaneously', () => {
  const res = calculateBitwise({
    inputA: '170',
    inputB: '204',
    baseA: 10,
    baseB: 10,
    shiftInput: '1',
    bits: 8,
    signedness: 'unsigned',
    operator: 'AND',
  });
  if (!res.ok) assert.fail(res.error);

  const byKey = new Map(res.data.comparison.map((row) => [row.key, row]));
  assert.equal(byKey.get('AND')?.hexPrefixed, '0x88');
  assert.equal(byKey.get('OR')?.hexPrefixed, '0xEE');
  assert.equal(byKey.get('XOR')?.hexPrefixed, '0x66');
  assert.equal(byKey.get('NOT')?.hexPrefixed, '0x55');
  assert.equal(byKey.get('SHL1')?.hexPrefixed, '0x54');
  assert.equal(byKey.get('LSHR1')?.hexPrefixed, '0x55');
  assert.equal(byKey.get('ASHR1')?.hexPrefixed, '0xD5');
});

test('invalid inputs and bounds return typed error results', () => {
  const empty = parseOperand('   ', 10, 8, 'unsigned');
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'empty');

  const prefixOnly = parseOperand('0x', 16, 8, 'unsigned');
  assert.equal(prefixOnly.ok, false);
  if (!prefixOnly.ok) assert.equal(prefixOnly.error, 'empty');

  const tooLong = parseOperand('1'.repeat(MAX_INPUT_LENGTH + 1), 2, 64, 'unsigned');
  assert.equal(tooLong.ok, false);
  if (!tooLong.ok) assert.equal(tooLong.error, 'tooLong');

  const badDigit = parseOperand('102', 2, 8, 'unsigned');
  assert.equal(badDigit.ok, false);
  if (!badDigit.ok) assert.equal(badDigit.error, 'invalidDigit');

  const negUnsigned = parseOperand('-1', 10, 8, 'unsigned');
  assert.equal(negUnsigned.ok, false);
  if (!negUnsigned.ok) assert.equal(negUnsigned.error, 'outOfRange');

  const overSigned = parseOperand('128', 10, 8, 'signed');
  assert.equal(overSigned.ok, false);
  if (!overSigned.ok) assert.equal(overSigned.error, 'outOfRange');

  const underSigned = parseOperand('-129', 10, 8, 'signed');
  assert.equal(underSigned.ok, false);
  if (!underSigned.ok) assert.equal(underSigned.error, 'outOfRange');

  const over64 = parseOperand('0x1_0000_0000_0000_0000', 16, 64, 'unsigned');
  assert.equal(over64.ok, false);
  if (!over64.ok) assert.equal(over64.error, 'outOfRange');

  const badShiftNeg = parseShiftAmount('-1', 8);
  assert.equal(badShiftNeg.ok, false);
  if (!badShiftNeg.ok) assert.equal(badShiftNeg.error, 'invalidShift');

  const badShiftHigh = parseShiftAmount('9', 8);
  assert.equal(badShiftHigh.ok, false);
  if (!badShiftHigh.ok) assert.equal(badShiftHigh.error, 'invalidShift');

  const badWidth = parseOperand('1', 10, 12 as BitWidth, 'unsigned');
  assert.equal(badWidth.ok, false);
  if (!badWidth.ok) assert.equal(badWidth.error, 'invalidWidth');

  const badOp = calculateBitwise({
    inputA: '1',
    inputB: '1',
    baseA: 10,
    baseB: 10,
    shiftInput: '1',
    bits: 8,
    signedness: 'unsigned',
    operator: 'BOGUS' as 'AND',
  });
  assert.equal(badOp.ok, false);
  if (!badOp.ok) assert.equal(badOp.error, 'invalidOperator');
});

test('power-of-two and mask-check properties evaluate accurately', () => {
  const res = calculateBitwise({
    inputA: '0b1111_0000',
    inputB: '0b0011_0000',
    baseA: 2,
    baseB: 2,
    shiftInput: '0',
    bits: 8,
    signedness: 'unsigned',
    operator: 'AND',
  });
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.properties.bitMaskMatchesA, true);
  assert.equal(res.data.properties.bitMaskMatchesB, false);

  const p2 = calculateBitwise({
    inputA: '1',
    inputB: '0',
    baseA: 10,
    baseB: 10,
    shiftInput: '5',
    bits: 8,
    signedness: 'unsigned',
    operator: 'SHL',
  });
  if (!p2.ok) assert.fail(p2.error);
  assert.equal(p2.data.result.decimalUnsigned, '32');
  assert.equal(p2.data.properties.isPowerOfTwo, true);
  assert.equal(p2.data.properties.popcount, 1);
  assert.equal(p2.data.properties.leadingZeros, 2);
  assert.equal(p2.data.properties.trailingZeros, 5);
});

test('decimal commas are accepted only as thousands separators', () => {
  const grouped = parseOperand('-1,000', 10, 16, 'signed');
  if (!grouped.ok) assert.fail(grouped.error);
  assert.equal(grouped.signed, -1000n);

  // A decimal comma or a misplaced comma must not silently become another number.
  for (const input of ['1,5', '12,34', '1,0000', '0,500', ',5', '5,']) {
    const res = parseOperand(input, 10, 16, 'unsigned');
    assert.equal(res.ok, false, input);
    if (!res.ok) assert.equal(res.error, 'invalidDigit', input);
  }
});

test('error details use the page labels, not English words', () => {
  const app = new URL('../src/apps/bitwise-operator-calculator/', import.meta.url);
  const { ui } = JSON.parse(fs.readFileSync(new URL('locales/de.json', app), 'utf8'));
  const detailFor = (input: string) => {
    const res = parseOperand(input, 10, 8, 'unsigned');
    assert.equal(res.ok, false, input);
    return localizeErrorDetail(ui, res.ok ? '' : res.detail);
  };

  assert.equal(detailFor('1,5'), ', · DEC');
  assert.equal(detailFor('256'), '8 Bit');
  assert.equal(detailFor('-1'), '0..255');
  const source = fs.readFileSync(new URL('App.tsx', app), 'utf8');
  assert.equal(source.split('localizeErrorDetail(ui, detail)').length - 1, 2);
});

test('an invalid character outside the BMP is quoted whole', () => {
  const res = parseOperand('1\u{1F600}', 10, 8, 'unsigned');
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.detail, '\u{1F600} (base 10)');
});

test('each result bit has a role, so its aria-label is announced', () => {
  const url = new URL('../src/apps/bitwise-operator-calculator/App.tsx', import.meta.url);
  const source = fs.readFileSync(url, 'utf8');
  const span = source
    .split('<span')
    .find((part) => part.split('</span>')[0].includes('ui.resultBitAria'));
  assert.match(span ?? '', /\brole="img"/);
});
