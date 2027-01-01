export const BIT_WIDTHS = [8, 16, 32, 64] as const;
export type BitWidth = (typeof BIT_WIDTHS)[number];

export const INPUT_BASES = [10, 16, 2, 8] as const;
export type InputBase = (typeof INPUT_BASES)[number];

export const BITWISE_OPERATORS = [
  'AND',
  'OR',
  'XOR',
  'NAND',
  'NOR',
  'XNOR',
  'NOT',
  'SHL',
  'LSHR',
  'ASHR',
  'ROL',
  'ROR',
] as const;
export type BitwiseOperator = (typeof BITWISE_OPERATORS)[number];

export type Signedness = 'unsigned' | 'signed';

export const MAX_INPUT_LENGTH = 256;

export type BitwiseErrorCode =
  | 'empty'
  | 'tooLong'
  | 'invalidDigit'
  | 'outOfRange'
  | 'invalidShift'
  | 'invalidWidth'
  | 'invalidOperator';

export type OperandReadout = {
  raw: bigint;
  unsigned: bigint;
  signed: bigint;
  detectedBase: InputBase | null;
  binary: string;
  binaryGrouped: string;
  hex: string;
  hexPrefixed: string;
  octal: string;
  octalPrefixed: string;
  decimalUnsigned: string;
  decimalSigned: string;
  decimalDisplay: string;
};

export type BitProperties = {
  popcount: number;
  leadingZeros: number;
  trailingZeros: number;
  isPowerOfTwo: boolean;
  isEven: boolean;
  isZero: boolean;
  highestSetBit: number | null;
  lowestSetBit: number | null;
  bitMaskMatchesA: boolean;
  bitMaskMatchesB: boolean;
};

export type ComparisonRow = {
  key: 'AND' | 'OR' | 'XOR' | 'NAND' | 'NOR' | 'XNOR' | 'NOT' | 'SHL1' | 'LSHR1' | 'ASHR1';
  symbol: string;
  raw: bigint;
  decimal: string;
  decimalUnsigned: string;
  decimalSigned: string;
  hexPrefixed: string;
  binaryGrouped: string;
  popcount: number;
};

export type BitwiseCalculationData = {
  bits: BitWidth;
  signedness: Signedness;
  operator: BitwiseOperator;
  shiftAmount: number;
  operandA: OperandReadout;
  operandB: OperandReadout;
  result: OperandReadout;
  properties: BitProperties;
  comparison: ComparisonRow[];
};

export type BitwiseCalculationResult =
  | { ok: true; data: BitwiseCalculationData }
  | { ok: false; error: BitwiseErrorCode; target?: 'a' | 'b' | 'shift'; detail?: string };

export type ParseOperandResult =
  | { ok: true; raw: bigint; unsigned: bigint; signed: bigint; detectedBase: InputBase | null }
  | { ok: false; error: BitwiseErrorCode; detail?: string };

export type ParseShiftResult =
  | { ok: true; shift: number }
  | { ok: false; error: BitwiseErrorCode; detail?: string };

const PREFIX_MAP: Readonly<Record<string, InputBase>> = {
  '0b': 2,
  '0o': 8,
  '0x': 16,
};

export const OPERATOR_SYMBOLS: Readonly<Record<BitwiseOperator, string>> = {
  AND: '&',
  OR: '|',
  XOR: '^',
  NAND: '~&',
  NOR: '~|',
  XNOR: '~^',
  NOT: '~',
  SHL: '<<',
  LSHR: '>>>',
  ASHR: '>>',
  ROL: 'ROL',
  ROR: 'ROR',
};

/** Rewrites the English parts of an error detail with the page's own labels. */
export function localizeErrorDetail(ui: Record<string, string>, detail = ''): string {
  const labels: Record<string, string> = {
    2: ui.baseBin,
    8: ui.baseOct,
    10: ui.baseDec,
    16: ui.baseHex,
  };
  return detail
    .replace(/ \(base (2|8|10|16)\)$/, (_, base: string) => ` · ${labels[base]}`)
    .replace(/^(\d+)-bit$/, (_, bits: string) => ui.widthOption.replace('{bits}', bits));
}

export function isValidBitWidth(value: number): value is BitWidth {
  return (BIT_WIDTHS as readonly number[]).includes(value);
}

export function isValidOperator(value: string): value is BitwiseOperator {
  return (BITWISE_OPERATORS as readonly string[]).includes(value);
}

export function isUnaryOperator(op: BitwiseOperator): boolean {
  return op === 'NOT';
}

export function isShiftOrRotateOperator(op: BitwiseOperator): boolean {
  return op === 'SHL' || op === 'LSHR' || op === 'ASHR' || op === 'ROL' || op === 'ROR';
}

export function maskForWidth(bits: BitWidth): bigint {
  return (1n << BigInt(bits)) - 1n;
}

export function signBitForWidth(bits: BitWidth): bigint {
  return 1n << BigInt(bits - 1);
}

export function toUnsigned(raw: bigint, bits: BitWidth): bigint {
  return raw & maskForWidth(bits);
}

export function toSigned(raw: bigint, bits: BitWidth): bigint {
  const masked = raw & maskForWidth(bits);
  const signBit = signBitForWidth(bits);
  return (masked & signBit) !== 0n ? masked - (1n << BigInt(bits)) : masked;
}

export function groupFromRight(str: string, size: number, separator: string): string {
  if (size <= 0 || str.length <= size) return str;
  const parts: string[] = [];
  for (let i = str.length; i > 0; i -= size) {
    const start = Math.max(0, i - size);
    parts.push(str.slice(start, i));
  }
  return parts.reverse().join(separator);
}

function charToDigit(ch: string): number {
  const code = ch.charCodeAt(0);
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 97 && code <= 122) return code - 87;
  if (code >= 65 && code <= 90) return code - 55;
  return -1;
}

export function formatBitString(raw: bigint, bits: BitWidth): string {
  return toUnsigned(raw, bits).toString(2).padStart(bits, '0');
}

export function formatHex(raw: bigint, bits: BitWidth, prefixed = true): string {
  const hex = toUnsigned(raw, bits)
    .toString(16)
    .toUpperCase()
    .padStart(bits / 4, '0');
  return prefixed ? `0x${hex}` : hex;
}

export function formatOctal(raw: bigint, bits: BitWidth, prefixed = true): string {
  const oct = toUnsigned(raw, bits).toString(8);
  return prefixed ? `0o${oct}` : oct;
}

export function formatOperandForInput(
  raw: bigint,
  bits: BitWidth,
  base: InputBase,
  signedness: Signedness,
): string {
  const unsigned = toUnsigned(raw, bits);
  if (base === 10) {
    return (signedness === 'signed' ? toSigned(raw, bits) : unsigned).toString(10);
  }
  if (base === 16) {
    const hex = unsigned.toString(16).toUpperCase();
    return bits === 8 ? `0x${hex.padStart(2, '0')}` : `0x${hex}`;
  }
  if (base === 2) {
    const bin = unsigned.toString(2);
    return bits === 8 ? `0b${bin.padStart(8, '0')}` : `0b${bin}`;
  }
  return `0o${unsigned.toString(8)}`;
}

export function buildOperandReadout(
  raw: bigint,
  bits: BitWidth,
  signedness: Signedness,
  detectedBase: InputBase | null = null,
): OperandReadout {
  const unsigned = toUnsigned(raw, bits);
  const signed = toSigned(raw, bits);
  const binary = formatBitString(unsigned, bits);
  const binaryGrouped = groupFromRight(binary, 4, ' ');
  const hex = formatHex(unsigned, bits, false);
  const hexPrefixed = `0x${hex}`;
  const octal = formatOctal(unsigned, bits, false);
  const octalPrefixed = `0o${octal}`;
  const decimalUnsigned = unsigned.toString(10);
  const decimalSigned = signed.toString(10);

  return {
    raw: unsigned,
    unsigned,
    signed,
    detectedBase,
    binary,
    binaryGrouped,
    hex,
    hexPrefixed,
    octal,
    octalPrefixed,
    decimalUnsigned,
    decimalSigned,
    decimalDisplay: signedness === 'signed' ? decimalSigned : decimalUnsigned,
  };
}

export function parseOperand(
  input: string,
  base: InputBase,
  bits: BitWidth,
  signedness: Signedness,
): ParseOperandResult {
  if (!isValidBitWidth(bits)) {
    return { ok: false, error: 'invalidWidth', detail: String(bits) };
  }
  if (input.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: 'tooLong', detail: String(MAX_INPUT_LENGTH) };
  }

  let cleaned = input.replace(/[\s_]+/g, '');
  if (!cleaned) {
    return { ok: false, error: 'empty' };
  }

  let isNegative = false;
  if (cleaned[0] === '-') {
    isNegative = true;
    cleaned = cleaned.slice(1);
  } else if (cleaned[0] === '+') {
    cleaned = cleaned.slice(1);
  }

  if (!cleaned) {
    return { ok: false, error: 'empty' };
  }

  let effectiveBase: InputBase = base;
  let detectedBase: InputBase | null = null;

  if (cleaned.length >= 2) {
    const prefix = cleaned.slice(0, 2).toLowerCase();
    const prefixBase = PREFIX_MAP[prefix];
    if (prefixBase !== undefined) {
      if (base === prefixBase) {
        cleaned = cleaned.slice(2);
      } else if (base === 10) {
        effectiveBase = prefixBase;
        detectedBase = prefixBase;
        cleaned = cleaned.slice(2);
      }
    }
  }

  // Commas count only as thousands separators: "1,5" must not become 15.
  if (effectiveBase === 10 && /^[1-9]\d{0,2}(,\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  }

  if (!cleaned) {
    return { ok: false, error: 'empty' };
  }

  const maxUnsigned = maskForWidth(bits);
  const signBit = signBitForWidth(bits);
  const maxSigned = signBit - 1n;
  const minSignedAbs = signBit;

  const bigBase = BigInt(effectiveBase);
  let magnitude = 0n;

  for (let i = 0; i < cleaned.length; i++) {
    // A whole code point, so the error never quotes half of a surrogate pair.
    const ch = String.fromCodePoint(cleaned.codePointAt(i)!);
    const d = charToDigit(ch);
    if (d < 0 || d >= effectiveBase) {
      return { ok: false, error: 'invalidDigit', detail: `${ch} (base ${effectiveBase})` };
    }
    magnitude = magnitude * bigBase + BigInt(d);
    if (magnitude > maxUnsigned) {
      return {
        ok: false,
        error: 'outOfRange',
        detail: `${bits}-bit`,
      };
    }
  }

  if (isNegative && magnitude !== 0n) {
    if (signedness === 'unsigned') {
      return { ok: false, error: 'outOfRange', detail: `0..${maxUnsigned.toString(10)}` };
    }
    if (magnitude > minSignedAbs) {
      return {
        ok: false,
        error: 'outOfRange',
        detail: `${(-minSignedAbs).toString(10)}..${maxSigned.toString(10)}`,
      };
    }
    const raw = toUnsigned(-magnitude, bits);
    return {
      ok: true,
      raw,
      unsigned: raw,
      signed: toSigned(raw, bits),
      detectedBase,
    };
  }

  // For decimal input in signed mode, enforce [-2^(N-1), 2^(N-1)-1].
  // For hex/bin/oct unsigned literals (e.g. 0xFF in 8-bit signed), allow the full bit pattern.
  if (effectiveBase === 10 && signedness === 'signed' && magnitude > maxSigned) {
    return {
      ok: false,
      error: 'outOfRange',
      detail: `${(-minSignedAbs).toString(10)}..${maxSigned.toString(10)}`,
    };
  }

  const raw = toUnsigned(magnitude, bits);
  return {
    ok: true,
    raw,
    unsigned: raw,
    signed: toSigned(raw, bits),
    detectedBase,
  };
}

export function parseShiftAmount(input: string, bits: BitWidth): ParseShiftResult {
  if (!isValidBitWidth(bits)) {
    return { ok: false, error: 'invalidWidth', detail: String(bits) };
  }
  const cleaned = input.replace(/[\s_]+/g, '');
  if (!cleaned) {
    return { ok: false, error: 'empty' };
  }
  if (!/^\+?\d+$/.test(cleaned)) {
    return { ok: false, error: 'invalidShift', detail: `0–${bits}` };
  }
  const val = Number(cleaned.replace(/^\+/, ''));
  if (!Number.isSafeInteger(val) || val < 0 || val > bits) {
    return { ok: false, error: 'invalidShift', detail: `0–${bits}` };
  }
  return { ok: true, shift: val };
}

export function computeBitwiseOp(
  aRaw: bigint,
  bRaw: bigint,
  op: BitwiseOperator,
  bits: BitWidth,
  shiftAmount = 0,
): bigint {
  const mask = maskForWidth(bits);
  const a = aRaw & mask;
  const b = bRaw & mask;
  const bigBits = BigInt(bits);
  const clampedShift = BigInt(Math.max(0, Math.min(bits, shiftAmount)));

  switch (op) {
    case 'AND':
      return a & b;
    case 'OR':
      return a | b;
    case 'XOR':
      return a ^ b;
    case 'NAND':
      return ~(a & b) & mask;
    case 'NOR':
      return ~(a | b) & mask;
    case 'XNOR':
      return ~(a ^ b) & mask;
    case 'NOT':
      return ~a & mask;
    case 'SHL':
      return clampedShift >= bigBits ? 0n : (a << clampedShift) & mask;
    case 'LSHR':
      return clampedShift >= bigBits ? 0n : a >> clampedShift;
    case 'ASHR': {
      const signedA = toSigned(a, bits);
      if (clampedShift >= bigBits) {
        return signedA < 0n ? mask : 0n;
      }
      return (signedA >> clampedShift) & mask;
    }
    case 'ROL': {
      const k = clampedShift % bigBits;
      if (k === 0n) return a;
      return ((a << k) | (a >> (bigBits - k))) & mask;
    }
    case 'ROR': {
      const k = clampedShift % bigBits;
      if (k === 0n) return a;
      return ((a >> k) | (a << (bigBits - k))) & mask;
    }
  }
}

export function countPopcount(raw: bigint, bits: BitWidth): number {
  let n = toUnsigned(raw, bits);
  let count = 0;
  while (n !== 0n) {
    n &= n - 1n;
    count++;
  }
  return count;
}

export function countLeadingZeros(raw: bigint, bits: BitWidth): number {
  const n = toUnsigned(raw, bits);
  if (n === 0n) return bits;
  return bits - n.toString(2).length;
}

export function countTrailingZeros(raw: bigint, bits: BitWidth): number {
  let n = toUnsigned(raw, bits);
  if (n === 0n) return bits;
  let count = 0;
  while ((n & 1n) === 0n) {
    n >>= 1n;
    count++;
  }
  return count;
}

export function toggleBit(raw: bigint, bitIndex: number, bits: BitWidth): bigint {
  if (bitIndex < 0 || bitIndex >= bits) return toUnsigned(raw, bits);
  return (raw ^ (1n << BigInt(bitIndex))) & maskForWidth(bits);
}

export function computeBitProperties(
  raw: bigint,
  aRaw: bigint,
  bRaw: bigint,
  bits: BitWidth,
): BitProperties {
  const u = toUnsigned(raw, bits);
  const a = toUnsigned(aRaw, bits);
  const b = toUnsigned(bRaw, bits);
  const isZero = u === 0n;
  const leadingZeros = countLeadingZeros(u, bits);
  const trailingZeros = countTrailingZeros(u, bits);

  return {
    popcount: countPopcount(u, bits),
    leadingZeros,
    trailingZeros,
    isPowerOfTwo: !isZero && (u & (u - 1n)) === 0n,
    isEven: (u & 1n) === 0n,
    isZero,
    highestSetBit: isZero ? null : bits - 1 - leadingZeros,
    lowestSetBit: isZero ? null : trailingZeros,
    bitMaskMatchesA: (a & b) === b,
    bitMaskMatchesB: (b & a) === a,
  };
}

export function buildComparisonTable(
  aRaw: bigint,
  bRaw: bigint,
  bits: BitWidth,
  signedness: Signedness,
): ComparisonRow[] {
  const specs: Array<{
    key: ComparisonRow['key'];
    symbol: string;
    op: BitwiseOperator;
    shift?: number;
  }> = [
    { key: 'AND', symbol: 'A & B', op: 'AND' },
    { key: 'OR', symbol: 'A | B', op: 'OR' },
    { key: 'XOR', symbol: 'A ^ B', op: 'XOR' },
    { key: 'NAND', symbol: '~(A & B)', op: 'NAND' },
    { key: 'NOR', symbol: '~(A | B)', op: 'NOR' },
    { key: 'XNOR', symbol: '~(A ^ B)', op: 'XNOR' },
    { key: 'NOT', symbol: '~A', op: 'NOT' },
    { key: 'SHL1', symbol: 'A << 1', op: 'SHL', shift: 1 },
    { key: 'LSHR1', symbol: 'A >>> 1', op: 'LSHR', shift: 1 },
    { key: 'ASHR1', symbol: 'A >> 1', op: 'ASHR', shift: 1 },
  ];

  return specs.map(({ key, symbol, op, shift }) => {
    const raw = computeBitwiseOp(aRaw, bRaw, op, bits, shift ?? 0);
    const readout = buildOperandReadout(raw, bits, signedness);
    return {
      key,
      symbol,
      raw,
      decimal: readout.decimalDisplay,
      decimalUnsigned: readout.decimalUnsigned,
      decimalSigned: readout.decimalSigned,
      hexPrefixed: readout.hexPrefixed,
      binaryGrouped: readout.binaryGrouped,
      popcount: countPopcount(raw, bits),
    };
  });
}

export function calculateBitwise(params: {
  inputA: string;
  inputB: string;
  baseA: InputBase;
  baseB: InputBase;
  shiftInput: string;
  bits: BitWidth;
  signedness: Signedness;
  operator: BitwiseOperator;
}): BitwiseCalculationResult {
  const { inputA, inputB, baseA, baseB, shiftInput, bits, signedness, operator } = params;

  if (!isValidBitWidth(bits)) {
    return { ok: false, error: 'invalidWidth', detail: String(bits) };
  }
  if (!isValidOperator(operator)) {
    return { ok: false, error: 'invalidOperator', detail: operator };
  }

  const parsedA = parseOperand(inputA, baseA, bits, signedness);
  if (!parsedA.ok) {
    return { ok: false, error: parsedA.error, target: 'a', detail: parsedA.detail };
  }

  let parsedB: ParseOperandResult;
  if (isUnaryOperator(operator) || isShiftOrRotateOperator(operator)) {
    // Try parsing B for the comparison table, falling back gracefully to 0n when B isn't used.
    const candidateB = parseOperand(inputB, baseB, bits, signedness);
    parsedB = candidateB.ok
      ? candidateB
      : { ok: true, raw: 0n, unsigned: 0n, signed: 0n, detectedBase: null };
  } else {
    parsedB = parseOperand(inputB, baseB, bits, signedness);
    if (!parsedB.ok) {
      return { ok: false, error: parsedB.error, target: 'b', detail: parsedB.detail };
    }
  }

  let shiftAmount = 0;
  if (isShiftOrRotateOperator(operator)) {
    const parsedShift = parseShiftAmount(shiftInput, bits);
    if (!parsedShift.ok) {
      return { ok: false, error: parsedShift.error, target: 'shift', detail: parsedShift.detail };
    }
    shiftAmount = parsedShift.shift;
  }

  const resultRaw = computeBitwiseOp(parsedA.raw, parsedB.raw, operator, bits, shiftAmount);
  const operandA = buildOperandReadout(parsedA.raw, bits, signedness, parsedA.detectedBase);
  const operandB = buildOperandReadout(parsedB.raw, bits, signedness, parsedB.detectedBase);
  const result = buildOperandReadout(resultRaw, bits, signedness);
  const properties = computeBitProperties(resultRaw, parsedA.raw, parsedB.raw, bits);
  const comparison = buildComparisonTable(parsedA.raw, parsedB.raw, bits, signedness);

  return {
    ok: true,
    data: {
      bits,
      signedness,
      operator,
      shiftAmount,
      operandA,
      operandB,
      result,
      properties,
      comparison,
    },
  };
}
