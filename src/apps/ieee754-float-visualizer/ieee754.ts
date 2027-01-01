export type FloatFormatId = 'binary16' | 'binary32' | 'binary64';
export type InputMode = 'decimal' | 'hex' | 'binary';
export type FloatClassification = 'normal' | 'subnormal' | 'zero' | 'infinity' | 'nan';
export type PresetId =
  | 'pointOne'
  | 'pointTwo'
  | 'pointOnePlusTwo'
  | 'pi'
  | 'negZero'
  | 'nan'
  | 'infinity'
  | 'maxNormal'
  | 'minSubnormal'
  | 'one';

export type FloatFormatSpec = {
  id: FloatFormatId;
  totalBits: number;
  expBits: number;
  mantBits: number;
  bias: number;
  maxBiasedExp: number;
  hexDigits: number;
  byteLength: number;
  minNormalExp: number;
  maxNormalExp: number;
  minSubnormalExp2: number;
  maxNormalHex: string;
  minSubnormalHex: string;
  canonicalNaNHex: string;
  maxApproxMag10: number;
  minApproxMag10: number;
};

export const FORMATS: Record<FloatFormatId, FloatFormatSpec> = {
  binary16: {
    id: 'binary16',
    totalBits: 16,
    expBits: 5,
    mantBits: 10,
    bias: 15,
    maxBiasedExp: 31,
    hexDigits: 4,
    byteLength: 2,
    minNormalExp: -14,
    maxNormalExp: 15,
    minSubnormalExp2: -24,
    maxNormalHex: '0x7bff',
    minSubnormalHex: '0x0001',
    canonicalNaNHex: '0x7e00',
    maxApproxMag10: 6,
    minApproxMag10: -10,
  },
  binary32: {
    id: 'binary32',
    totalBits: 32,
    expBits: 8,
    mantBits: 23,
    bias: 127,
    maxBiasedExp: 255,
    hexDigits: 8,
    byteLength: 4,
    minNormalExp: -126,
    maxNormalExp: 127,
    minSubnormalExp2: -149,
    maxNormalHex: '0x7f7fffff',
    minSubnormalHex: '0x00000001',
    canonicalNaNHex: '0x7fc00000',
    maxApproxMag10: 40,
    minApproxMag10: -48,
  },
  binary64: {
    id: 'binary64',
    totalBits: 64,
    expBits: 11,
    mantBits: 52,
    bias: 1023,
    maxBiasedExp: 2047,
    hexDigits: 16,
    byteLength: 8,
    minNormalExp: -1022,
    maxNormalExp: 1023,
    minSubnormalExp2: -1074,
    maxNormalHex: '0x7fefffffffffffff',
    minSubnormalHex: '0x0000000000000001',
    canonicalNaNHex: '0x7ff8000000000000',
    maxApproxMag10: 310,
    minApproxMag10: -326,
  },
};

export const FORMAT_ORDER: readonly FloatFormatId[] = ['binary16', 'binary32', 'binary64'];
export const MAX_INPUT_LENGTH = 160;

export type FloatErrorCode =
  | 'empty'
  | 'tooLong'
  | 'invalidDecimal'
  | 'invalidHex'
  | 'hexTooWide'
  | 'invalidBinary'
  | 'binaryTooWide';

export type ExactDecimal = {
  negative: boolean;
  digits: bigint;
  exp10: number;
};

export type DecodedFloat = {
  format: FloatFormatSpec;
  bits: bigint;
  bitArray: number[];
  signBit: 0 | 1;
  exponentBits: number;
  exponentBinary: string;
  unbiasedExponent: number | null;
  mantissaBits: bigint;
  mantissaBinary: string;
  mantissaHex: string;
  binaryRaw: string;
  binaryGrouped: string;
  hexRaw: string;
  hexPrefixed: string;
  classification: FloatClassification;
  isNegativeZero: boolean;
  isQuietNaN: boolean;
  exactDecimal: string;
  shortDecimal: string;
  exactError: string | null;
  shortError: string | null;
  isExactMatch: boolean;
  ulpExp2: number | null;
  ulpDecimal: string | null;
  ulpExact: string | null;
  significandDisplay: string;
  effectiveExp2: number | null;
  bytesHex: string[];
  jsNumber: number;
};

export type FloatResult =
  | { ok: true; data: DecodedFloat }
  | { ok: false; error: FloatErrorCode; detail?: string };

const DECIMAL_PATTERN = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
const HEX_PATTERN = /^[0-9a-fA-F]+$/;
const BIN_PATTERN = /^[01]+$/;

function bitLength(value: bigint): number {
  if (value === 0n) return 0;
  return value.toString(2).length;
}

function pow10(exp: number): bigint {
  return exp <= 0 ? 1n : 10n ** BigInt(exp);
}

function pow5(exp: number): bigint {
  return exp <= 0 ? 1n : 5n ** BigInt(exp);
}

function formatScaledBigInt(negative: boolean, digits: bigint, exp10: number): string {
  if (digits === 0n) {
    return negative ? '-0' : '0';
  }
  const sign = negative ? '-' : '';
  const str = digits.toString(10);
  if (exp10 >= 0) {
    return sign + str + '0'.repeat(exp10);
  }
  const fracLen = -exp10;
  if (str.length <= fracLen) {
    return sign + '0.' + '0'.repeat(fracLen - str.length) + str;
  }
  const split = str.length - fracLen;
  return sign + str.slice(0, split) + '.' + str.slice(split);
}

function trimExactDecimal(negative: boolean, digits: bigint, exp10: number): ExactDecimal {
  if (digits === 0n) {
    return { negative, digits: 0n, exp10: 0 };
  }
  let d = digits;
  let e = exp10;
  while (d % 10n === 0n) {
    d /= 10n;
    e += 1;
  }
  return { negative, digits: d, exp10: e };
}

function exactPowerOfTwo(negative: boolean, exp2: number): ExactDecimal {
  if (exp2 >= 0) {
    return trimExactDecimal(negative, 1n << BigInt(exp2), 0);
  }
  const k = -exp2;
  return trimExactDecimal(negative, pow5(k), -k);
}

function exactSignificandPow2(
  negative: boolean,
  significand: bigint,
  exp2: number,
): ExactDecimal {
  if (significand === 0n) {
    return { negative, digits: 0n, exp10: 0 };
  }
  let s = significand;
  let e = exp2;
  while (e < 0 && (s & 1n) === 0n) {
    s >>= 1n;
    e += 1;
  }
  if (e >= 0) {
    return trimExactDecimal(negative, s << BigInt(e), 0);
  }
  const k = -e;
  return trimExactDecimal(negative, s * pow5(k), -k);
}

function formatScientific(dec: ExactDecimal, maxSigDigits = 10): string {
  if (dec.digits === 0n) {
    return dec.negative ? '-0' : '0';
  }
  const full = formatScaledBigInt(dec.negative, dec.digits, dec.exp10);
  if (full.replace(/^-/, '').length <= 18) {
    return full;
  }
  const raw = dec.digits.toString(10);
  const sciExp = raw.length - 1 + dec.exp10;
  const sign = dec.negative ? '-' : '';
  if (raw.length <= maxSigDigits) {
    const mantissa = raw.length === 1 ? raw : raw[0] + '.' + raw.slice(1);
    return `${sign}${mantissa}e${sciExp >= 0 ? '+' : ''}${sciExp}`;
  }
  const keep = raw.slice(0, maxSigDigits);
  const roundDigit = Number(raw[maxSigDigits]);
  let rounded = BigInt(keep);
  if (roundDigit >= 5) {
    rounded += 1n;
  }
  let roundedStr = rounded.toString(10);
  let finalExp = sciExp;
  if (roundedStr.length > maxSigDigits) {
    roundedStr = roundedStr.slice(0, maxSigDigits);
    finalExp += 1;
  }
  roundedStr = roundedStr.replace(/0+$/, '');
  if (roundedStr.length === 0) {
    return '0';
  }
  const mantissa =
    roundedStr.length === 1 ? roundedStr : roundedStr[0] + '.' + roundedStr.slice(1);
  return `${sign}${mantissa}e${finalExp >= 0 ? '+' : ''}${finalExp}`;
}

// Binary64 needs up to 17 significant digits to decode back to the same bits, so it uses JavaScript's
// shortest round-trip text. Binary16 and Binary32 already round-trip at 10 significant digits.
function shortDecimalText(format: FloatFormatSpec, dec: ExactDecimal, value: number): string {
  return format.id === 'binary64' ? String(value) : formatScientific(dec, 10);
}

function subtractExactDecimals(a: ExactDecimal, b: ExactDecimal): ExactDecimal | null {
  if (a.digits === 0n && b.digits === 0n) {
    return { negative: false, digits: 0n, exp10: 0 };
  }
  const aMag = a.digits === 0n ? 0 : a.digits.toString(10).length - 1 + a.exp10;
  const bMag = b.digits === 0n ? 0 : b.digits.toString(10).length - 1 + b.exp10;
  const minExp = Math.min(a.digits === 0n ? 0 : a.exp10, b.digits === 0n ? 0 : b.exp10);
  const maxMag = Math.max(aMag, bMag);
  if (maxMag - minExp > 2000) {
    return null;
  }
  const aShift = a.digits === 0n ? 0 : a.exp10 - minExp;
  const bShift = b.digits === 0n ? 0 : b.exp10 - minExp;
  const aSigned = (a.negative ? -1n : 1n) * a.digits * pow10(aShift);
  const bSigned = (b.negative ? -1n : 1n) * b.digits * pow10(bShift);
  const diff = aSigned - bSigned;
  if (diff === 0n) {
    return { negative: false, digits: 0n, exp10: 0 };
  }
  return trimExactDecimal(diff < 0n, diff < 0n ? -diff : diff, minExp);
}

function bitsToJsNumber(format: FloatFormatSpec, bits: bigint): number {
  const buf = new ArrayBuffer(format.byteLength);
  const view = new DataView(buf);
  if (format.id === 'binary32') {
    view.setUint32(0, Number(bits & 0xffffffffn), false);
    return view.getFloat32(0, false);
  }
  if (format.id === 'binary64') {
    view.setBigUint64(0, bits & 0xffffffffffffffffn, false);
    return view.getFloat64(0, false);
  }
  const sign = (bits >> 15n) & 1n;
  const exp = Number((bits >> 10n) & 0x1fn);
  const mant = bits & 0x3ffn;
  const signMult = sign === 1n ? -1 : 1;
  if (exp === 0x1f) {
    return mant === 0n ? signMult * Infinity : NaN;
  }
  if (exp === 0) {
    if (mant === 0n) return sign === 1n ? -0 : 0;
    return signMult * Number(mant) * 2 ** -24;
  }
  return signMult * (1 + Number(mant) / 1024) * 2 ** (exp - 15);
}

function packSpecial(
  format: FloatFormatSpec,
  sign: 0 | 1,
  biasedExp: number,
  mantissa: bigint,
): bigint {
  const expShift = BigInt(format.mantBits);
  const signShift = BigInt(format.expBits + format.mantBits);
  return (BigInt(sign) << signShift) | (BigInt(biasedExp) << expShift) | mantissa;
}

function packCanonicalNaN(format: FloatFormatSpec, sign: 0 | 1): bigint {
  const quietBit = 1n << BigInt(format.mantBits - 1);
  return packSpecial(format, sign, format.maxBiasedExp, quietBit);
}

function roundDecimalToBits(format: FloatFormatSpec, dec: ExactDecimal): bigint {
  const sign: 0 | 1 = dec.negative ? 1 : 0;
  if (dec.digits === 0n) {
    return packSpecial(format, sign, 0, 0n);
  }
  const rawStr = dec.digits.toString(10);
  const mag10 = rawStr.length - 1 + dec.exp10;
  if (mag10 > format.maxApproxMag10) {
    return packSpecial(format, sign, format.maxBiasedExp, 0n);
  }
  if (mag10 < format.minApproxMag10) {
    return packSpecial(format, sign, 0, 0n);
  }

  let num = dec.digits;
  let den = 1n;
  if (dec.exp10 >= 0) {
    num *= pow10(dec.exp10);
  } else {
    den = pow10(-dec.exp10);
  }

  // Find floor(log2(num / den)) using bit lengths
  let e2 = bitLength(num) - bitLength(den);
  const comparePow2 = (exponent: number): number => {
    if (exponent >= 0) {
      const rhs = den << BigInt(exponent);
      return num < rhs ? -1 : num > rhs ? 1 : 0;
    }
    const lhs = num << BigInt(-exponent);
    return lhs < den ? -1 : lhs > den ? 1 : 0;
  };
  while (comparePow2(e2) < 0) e2 -= 1;
  while (comparePow2(e2 + 1) >= 0) e2 += 1;

  const minNormalE = 1 - format.bias;
  const maxNormalE = format.maxNormalExp;
  const mantBitsBig = BigInt(format.mantBits);
  const mantMask = (1n << mantBitsBig) - 1n;

  if (e2 > maxNormalE) {
    return packSpecial(format, sign, format.maxBiasedExp, 0n);
  }

  const isNormalCandidate = e2 >= minNormalE;
  const ulpExp = isNormalCandidate ? e2 - format.mantBits : minNormalE - format.mantBits;
  if (!isNormalCandidate && e2 < ulpExp - 1) {
    return packSpecial(format, sign, 0, 0n);
  }

  let dividend = num;
  let divisor = den;
  if (ulpExp >= 0) {
    divisor = den << BigInt(ulpExp);
  } else {
    dividend = num << BigInt(-ulpExp);
  }

  let q = dividend / divisor;
  const rem = dividend % divisor;
  const twiceRem = rem << 1n;
  if (twiceRem > divisor || (twiceRem === divisor && (q & 1n) === 1n)) {
    q += 1n;
  }

  if (isNormalCandidate) {
    const overflowThreshold = 1n << BigInt(format.mantBits + 1);
    if (q >= overflowThreshold) {
      q >>= 1n;
      e2 += 1;
      if (e2 > maxNormalE) {
        return packSpecial(format, sign, format.maxBiasedExp, 0n);
      }
    }
    return packSpecial(format, sign, e2 + format.bias, q & mantMask);
  }

  if (q === 0n) {
    return packSpecial(format, sign, 0, 0n);
  }
  const normalThreshold = 1n << mantBitsBig;
  if (q >= normalThreshold) {
    return packSpecial(format, sign, 1, 0n);
  }
  return packSpecial(format, sign, 0, q);
}

function groupBinary(bits: string, size = 4): string {
  const parts: string[] = [];
  for (let i = 0; i < bits.length; i += size) {
    parts.push(bits.slice(i, i + size));
  }
  return parts.join(' ');
}

function getSignificandFractionDisplay(
  isNormal: boolean,
  mantissaBits: bigint,
  mantBits: number,
): string {
  const lead = isNormal ? '1' : '0';
  if (mantissaBits === 0n) {
    return `${lead}.0`;
  }
  // Exact decimal value of mantissa / 2^mantBits (up to 16 digits display)
  const fracDec = exactSignificandPow2(false, mantissaBits, -mantBits);
  const full = formatScaledBigInt(false, fracDec.digits, fracDec.exp10);
  const dot = full.indexOf('.');
  const fracPart = dot >= 0 ? full.slice(dot + 1) : '';
  const trimmed = fracPart.length > 16 ? fracPart.slice(0, 16) + '…' : fracPart;
  return `${lead}.${trimmed || '0'}`;
}

export function decodeBits(
  formatId: FloatFormatId,
  rawBits: bigint,
  inputDecimal?: ExactDecimal | null,
): DecodedFloat {
  const format = FORMATS[formatId];
  const mask = (1n << BigInt(format.totalBits)) - 1n;
  const bits = rawBits & mask;

  const signBit: 0 | 1 = ((bits >> BigInt(format.expBits + format.mantBits)) & 1n) === 1n ? 1 : 0;
  const expMask = (1n << BigInt(format.expBits)) - 1n;
  const mantMask = (1n << BigInt(format.mantBits)) - 1n;
  const exponentBits = Number((bits >> BigInt(format.mantBits)) & expMask);
  const mantissaBits = bits & mantMask;

  const binaryRaw = bits.toString(2).padStart(format.totalBits, '0');
  const bitArray = Array.from(binaryRaw, (ch) => (ch === '1' ? 1 : 0));
  const exponentBinary = binaryRaw.slice(1, 1 + format.expBits);
  const mantissaBinary = binaryRaw.slice(1 + format.expBits);
  const binaryGrouped = `${binaryRaw[0]} ${exponentBinary} ${groupBinary(mantissaBinary, 4)}`;

  const hexRaw = bits.toString(16).padStart(format.hexDigits, '0');
  const hexPrefixed = '0x' + hexRaw;
  const mantissaHex = '0x' + mantissaBits.toString(16).padStart(Math.ceil(format.mantBits / 4), '0');

  const bytesHex: string[] = [];
  for (let i = 0; i < format.byteLength; i += 1) {
    bytesHex.push(hexRaw.slice(i * 2, i * 2 + 2));
  }

  const jsNumber = bitsToJsNumber(format, bits);

  let classification: FloatClassification = 'normal';
  let isNegativeZero = false;
  let isQuietNaN = false;
  let unbiasedExponent: number | null = null;
  let effectiveExp2: number | null = null;
  let exactDecimal = '';
  let shortDecimal = '';
  let exactDecObj: ExactDecimal | null = null;
  let ulpExp2: number | null = null;
  let significandDisplay = '0';

  if (exponentBits === format.maxBiasedExp) {
    if (mantissaBits === 0n) {
      classification = 'infinity';
      exactDecimal = signBit === 1 ? '-Infinity' : 'Infinity';
      shortDecimal = exactDecimal;
      significandDisplay = signBit === 1 ? '-∞' : '+∞';
    } else {
      classification = 'nan';
      const quietMask = 1n << BigInt(format.mantBits - 1);
      isQuietNaN = (mantissaBits & quietMask) !== 0n;
      exactDecimal = 'NaN';
      // The parser reads '-NaN', so switching to decimal mode keeps the sign bit.
      shortDecimal = signBit === 1 ? '-NaN' : 'NaN';
      significandDisplay = 'NaN';
    }
  } else if (exponentBits === 0) {
    if (mantissaBits === 0n) {
      classification = 'zero';
      isNegativeZero = signBit === 1;
      exactDecimal = isNegativeZero ? '-0' : '0';
      shortDecimal = exactDecimal;
      exactDecObj = { negative: isNegativeZero, digits: 0n, exp10: 0 };
      ulpExp2 = format.minSubnormalExp2;
      significandDisplay = '0.0';
    } else {
      classification = 'subnormal';
      unbiasedExponent = 1 - format.bias;
      effectiveExp2 = 1 - format.bias;
      ulpExp2 = format.minSubnormalExp2;
      exactDecObj = exactSignificandPow2(
        signBit === 1,
        mantissaBits,
        format.minSubnormalExp2,
      );
      exactDecimal = formatScaledBigInt(exactDecObj.negative, exactDecObj.digits, exactDecObj.exp10);
      shortDecimal = shortDecimalText(format, exactDecObj, jsNumber);
      significandDisplay = getSignificandFractionDisplay(false, mantissaBits, format.mantBits);
    }
  } else {
    classification = 'normal';
    unbiasedExponent = exponentBits - format.bias;
    effectiveExp2 = unbiasedExponent;
    ulpExp2 = unbiasedExponent - format.mantBits;
    const significand = (1n << BigInt(format.mantBits)) | mantissaBits;
    exactDecObj = exactSignificandPow2(signBit === 1, significand, ulpExp2);
    exactDecimal = formatScaledBigInt(exactDecObj.negative, exactDecObj.digits, exactDecObj.exp10);
    shortDecimal = shortDecimalText(format, exactDecObj, jsNumber);
    significandDisplay = getSignificandFractionDisplay(true, mantissaBits, format.mantBits);
  }

  let ulpDecimal: string | null = null;
  let ulpExact: string | null = null;
  if (ulpExp2 !== null) {
    const ulpDecObj = exactPowerOfTwo(false, ulpExp2);
    ulpExact = formatScaledBigInt(false, ulpDecObj.digits, ulpDecObj.exp10);
    ulpDecimal = formatScientific(ulpDecObj, 8);
  }

  let exactError: string | null = null;
  let shortError: string | null = null;
  let isExactMatch = false;
  if (inputDecimal && exactDecObj !== null) {
    const diff = subtractExactDecimals(exactDecObj, inputDecimal);
    if (diff !== null) {
      if (diff.digits === 0n) {
        isExactMatch = true;
        exactError = '0';
        shortError = '0';
      } else {
        const rawDiff = formatScaledBigInt(diff.negative, diff.digits, diff.exp10);
        const signPrefix = diff.negative ? '' : '+';
        exactError = signPrefix + rawDiff;
        shortError = signPrefix + formatScientific(diff, 8);
      }
    }
  }

  return {
    format,
    bits,
    bitArray,
    signBit,
    exponentBits,
    exponentBinary,
    unbiasedExponent,
    mantissaBits,
    mantissaBinary,
    mantissaHex,
    binaryRaw,
    binaryGrouped,
    hexRaw,
    hexPrefixed,
    classification,
    isNegativeZero,
    isQuietNaN,
    exactDecimal,
    shortDecimal,
    exactError,
    shortError,
    isExactMatch,
    ulpExp2,
    ulpDecimal,
    ulpExact,
    significandDisplay,
    effectiveExp2,
    bytesHex,
    jsNumber,
  };
}

export function parseDecimalExact(raw: string): ExactDecimal | null {
  const cleaned = raw.trim().replace(/[\s_]+/g, '');
  if (!cleaned) return null;
  const match = DECIMAL_PATTERN.exec(cleaned);
  if (!match) return null;
  const signStr = match[1] ?? '';
  const intPart = match[2] ?? '';
  const fracPart1 = match[3] ?? '';
  const fracPart2 = match[4] ?? '';
  const expPart = match[5] ?? '0';
  const fracPart = match[4] !== undefined ? fracPart2 : fracPart1;
  const negative = signStr === '-';
  const combinedDigits = intPart + fracPart;
  if (!combinedDigits) return null;
  const expNum = Number(expPart);
  if (!Number.isSafeInteger(expNum)) {
    return null;
  }
  const digits = BigInt(combinedDigits);
  const exp10 = expNum - fracPart.length;
  return trimExactDecimal(negative, digits, exp10);
}

export function parseAndDecode(
  formatId: FloatFormatId,
  mode: InputMode,
  rawInput: string,
): FloatResult {
  const format = FORMATS[formatId];
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }
  if (trimmed.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: 'tooLong', detail: String(MAX_INPUT_LENGTH) };
  }

  if (mode === 'hex') {
    const cleaned = trimmed.replace(/[\s_]+/g, '').replace(/^0[xX]/, '');
    if (!cleaned || !HEX_PATTERN.test(cleaned)) {
      return { ok: false, error: 'invalidHex' };
    }
    if (cleaned.length > format.hexDigits) {
      return { ok: false, error: 'hexTooWide', detail: String(format.hexDigits) };
    }
    return { ok: true, data: decodeBits(formatId, BigInt('0x' + cleaned), null) };
  }

  if (mode === 'binary') {
    const cleaned = trimmed.replace(/[\s_]+/g, '').replace(/^0[bB]/, '');
    if (!cleaned || !BIN_PATTERN.test(cleaned)) {
      return { ok: false, error: 'invalidBinary' };
    }
    if (cleaned.length > format.totalBits) {
      return { ok: false, error: 'binaryTooWide', detail: String(format.totalBits) };
    }
    return { ok: true, data: decodeBits(formatId, BigInt('0b' + cleaned), null) };
  }

  // Decimal mode
  const compact = trimmed.replace(/[\s_]+/g, '');
  const lower = compact.toLowerCase();
  if (lower === 'nan' || lower === '+nan') {
    return { ok: true, data: decodeBits(formatId, packCanonicalNaN(format, 0), null) };
  }
  if (lower === '-nan') {
    return { ok: true, data: decodeBits(formatId, packCanonicalNaN(format, 1), null) };
  }
  if (lower === 'infinity' || lower === '+infinity' || lower === 'inf' || lower === '+inf') {
    return { ok: true, data: decodeBits(formatId, packSpecial(format, 0, format.maxBiasedExp, 0n), null) };
  }
  if (lower === '-infinity' || lower === '-inf') {
    return { ok: true, data: decodeBits(formatId, packSpecial(format, 1, format.maxBiasedExp, 0n), null) };
  }

  const exact = parseDecimalExact(compact);
  if (!exact) {
    return { ok: false, error: 'invalidDecimal' };
  }
  const bits = roundDecimalToBits(format, exact);
  return { ok: true, data: decodeBits(formatId, bits, exact) };
}

export function flipBit(formatId: FloatFormatId, bits: bigint, bitIndexFromMsb: number): bigint {
  const format = FORMATS[formatId];
  if (bitIndexFromMsb < 0 || bitIndexFromMsb >= format.totalBits) {
    return bits;
  }
  const shift = BigInt(format.totalBits - 1 - bitIndexFromMsb);
  return bits ^ (1n << shift);
}

export function getPresetInput(
  formatId: FloatFormatId,
  presetId: PresetId,
): { mode: InputMode; value: string } {
  const format = FORMATS[formatId];
  switch (presetId) {
    case 'pointOne':
      return { mode: 'decimal', value: '0.1' };
    case 'pointTwo':
      return { mode: 'decimal', value: '0.2' };
    case 'pointOnePlusTwo': {
      const a = parseAndDecode(formatId, 'decimal', '0.1');
      const b = parseAndDecode(formatId, 'decimal', '0.2');
      if (a.ok && b.ok) {
        const sumNum = a.data.jsNumber + b.data.jsNumber;
        const buf = new ArrayBuffer(8);
        const view = new DataView(buf);
        if (formatId === 'binary64') {
          view.setFloat64(0, sumNum, false);
          return {
            mode: 'hex',
            value: '0x' + view.getBigUint64(0, false).toString(16).padStart(16, '0'),
          };
        }
        if (formatId === 'binary32') {
          view.setFloat32(0, sumNum, false);
          return {
            mode: 'hex',
            value: '0x' + view.getUint32(0, false).toString(16).padStart(8, '0'),
          };
        }
        // binary16: encode JS sum via exact decimal string
        const sumDec = parseDecimalExact(String(sumNum));
        if (sumDec) {
          const sumBits = roundDecimalToBits(format, sumDec);
          return {
            mode: 'hex',
            value: '0x' + sumBits.toString(16).padStart(4, '0'),
          };
        }
      }
      return { mode: 'decimal', value: '0.3' };
    }
    case 'pi':
      return { mode: 'decimal', value: '3.14159265' };
    case 'negZero':
      return { mode: 'decimal', value: '-0' };
    case 'nan':
      return { mode: 'decimal', value: 'NaN' };
    case 'infinity':
      return { mode: 'decimal', value: 'Infinity' };
    case 'maxNormal':
      return { mode: 'hex', value: format.maxNormalHex };
    case 'minSubnormal':
      return { mode: 'hex', value: format.minSubnormalHex };
    case 'one':
      return { mode: 'decimal', value: '1.0' };
  }
}

export function convertFormatBits(
  fromFormat: FloatFormatId,
  toFormat: FloatFormatId,
  bits: bigint,
): { mode: InputMode; value: string } {
  if (fromFormat === toFormat) {
    const decoded = decodeBits(fromFormat, bits, null);
    return { mode: 'hex', value: decoded.hexPrefixed };
  }
  const source = decodeBits(fromFormat, bits, null);
  if (source.classification === 'nan') {
    return { mode: 'hex', value: packCanonicalNaN(FORMATS[toFormat], source.signBit).toString(16).padStart(FORMATS[toFormat].hexDigits, '0').replace(/^/, '0x') };
  }
  if (source.classification === 'infinity') {
    return { mode: 'hex', value: packSpecial(FORMATS[toFormat], source.signBit, FORMATS[toFormat].maxBiasedExp, 0n).toString(16).padStart(FORMATS[toFormat].hexDigits, '0').replace(/^/, '0x') };
  }
  if (source.classification === 'zero') {
    return { mode: 'decimal', value: source.isNegativeZero ? '-0' : '0' };
  }
  const exactDec = parseDecimalExact(source.exactDecimal);
  if (!exactDec) {
    return { mode: 'decimal', value: source.shortDecimal };
  }
  const targetBits = roundDecimalToBits(FORMATS[toFormat], exactDec);
  return {
    mode: 'hex',
    value: '0x' + targetBits.toString(16).padStart(FORMATS[toFormat].hexDigits, '0'),
  };
}
