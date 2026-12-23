export const MAX_EXPONENT = 300;
export const MAX_DECIMAL_EXPONENT = 20;
export const MIN_SIG_FIGS = 1;
export const MAX_SIG_FIGS = 15;
const MAX_INPUT_LENGTH = 500;

export type SciResult = {
  normalizedInput: string;
  sign: '' | '-';
  mantissa: string;
  exponent: number;
  scientific: string;
  eNotation: string;
  engineering: string;
  decimal: string;
  sigFigs: number;
  orderOfMagnitude: number;
};

type ParsedNumber = {
  normalizedInput: string;
  sign: '' | '-';
  intPart: string;
  fracPart: string;
  hasDecimalPoint: boolean;
  inputExp: number;
};

const MANTISSA_PATTERN = /^([+-])?(?:(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d*))?|\.(\d+))$/;
const E_NOTATION_PATTERN = /^(.+?)[eE]([+-]?\d+)$/;
const POW10_NOTATION_PATTERN = /^(.+?)\s*[*xX×]\s*10\^\s*\(?([+-]?\d+)\)?$/;
// "1,234" and "12,345,678" are thousands groups. Any other comma between digits is a decimal
// comma, so "3,5" reads as 3.5 and "0,001" as 0.001 (a leading zero never starts a group).
const THOUSANDS_GROUPS_PATTERN = /^[+-]?[1-9]\d{0,2}(?:,\d{3})+$/;
const DECIMAL_COMMA_PATTERN = /^[+-]?\d+,\d+$/;

function parseMantissa(rawMantissa: string): {
  sign: '' | '-';
  intPart: string;
  fracPart: string;
  hasDecimalPoint: boolean;
  cleanMantissa: string;
} | null {
  const isDecimalComma =
    DECIMAL_COMMA_PATTERN.test(rawMantissa) && !THOUSANDS_GROUPS_PATTERN.test(rawMantissa);
  const match = MANTISSA_PATTERN.exec(isDecimalComma ? rawMantissa.replace(',', '.') : rawMantissa);
  if (!match) return null;

  const sign: '' | '-' = match[1] === '-' ? '-' : '';
  const rawInt = match[2] ? match[2].replaceAll(',', '') : '';
  const hasDecimalPoint = match[3] !== undefined || match[4] !== undefined;
  const fracPart = match[3] ?? match[4] ?? '';
  const cleanMantissa = `${sign}${rawInt}${hasDecimalPoint ? '.' : ''}${fracPart}`;

  return {
    sign,
    intPart: rawInt,
    fracPart,
    hasDecimalPoint,
    cleanMantissa,
  };
}

function parseInput(raw: string): ParsedNumber | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replaceAll('\u2212', '-');
  if (!trimmed || trimmed.length > MAX_INPUT_LENGTH) return null;

  let mantissaStr = trimmed;
  let inputExp = 0;
  let expStyle: 'none' | 'e' | 'pow10' = 'none';

  const powMatch = POW10_NOTATION_PATTERN.exec(trimmed);
  if (powMatch) {
    mantissaStr = powMatch[1].trim();
    inputExp = Number.parseInt(powMatch[2], 10);
    expStyle = 'pow10';
  } else {
    const eMatch = E_NOTATION_PATTERN.exec(trimmed);
    if (eMatch) {
      mantissaStr = eMatch[1];
      inputExp = Number.parseInt(eMatch[2], 10);
      expStyle = 'e';
    }
  }

  if (!Number.isSafeInteger(inputExp) || Math.abs(inputExp) > MAX_EXPONENT) {
    return null;
  }

  const parsedMantissa = parseMantissa(mantissaStr);
  if (!parsedMantissa) return null;

  const normalizedInput =
    expStyle === 'pow10'
      ? `${parsedMantissa.cleanMantissa} × 10^${inputExp}`
      : expStyle === 'e'
        ? `${parsedMantissa.cleanMantissa}e${inputExp}`
        : parsedMantissa.cleanMantissa;

  return {
    normalizedInput,
    sign: parsedMantissa.sign,
    intPart: parsedMantissa.intPart,
    fracPart: parsedMantissa.fracPart,
    hasDecimalPoint: parsedMantissa.hasDecimalPoint,
    inputExp,
  };
}

/**
 * Adds 1 to an unsigned integer digit string (e.g. "299" -> "300", "99" -> "100").
 */
function incrementDigits(digits: string): string {
  let carry = 1;
  const chars = digits.split('');
  for (let i = chars.length - 1; i >= 0 && carry > 0; i--) {
    const sum = Number(chars[i]) + carry;
    if (sum >= 10) {
      chars[i] = String(sum - 10);
      carry = 1;
    } else {
      chars[i] = String(sum);
      carry = 0;
    }
  }
  return carry > 0 ? `1${chars.join('')}` : chars.join('');
}

/**
 * Rounds significant digits half-away-from-zero to targetSigFigs, returning
 * updated digits and exponent delta (0 or +1 when carrying past 9.99... -> 1.0...).
 */
function roundSignificantDigits(
  sigDigits: string,
  targetSigFigs: number,
): { digits: string; exponentDelta: number } {
  if (targetSigFigs > sigDigits.length) {
    return { digits: sigDigits.padEnd(targetSigFigs, '0'), exponentDelta: 0 };
  }
  if (targetSigFigs === sigDigits.length) {
    return { digits: sigDigits, exponentDelta: 0 };
  }

  const kept = sigDigits.slice(0, targetSigFigs);
  const nextDigit = sigDigits[targetSigFigs];
  if (nextDigit < '5') {
    return { digits: kept, exponentDelta: 0 };
  }

  const incremented = incrementDigits(kept);
  if (incremented.length > targetSigFigs) {
    return {
      digits: incremented.slice(0, targetSigFigs),
      exponentDelta: 1,
    };
  }
  return { digits: incremented, exponentDelta: 0 };
}

function formatMantissa(sigDigits: string): string {
  if (sigDigits.length <= 1) return sigDigits;
  return `${sigDigits[0]}.${sigDigits.slice(1)}`;
}

function formatEngineering(sign: '' | '-', sigDigits: string, exponent: number): string {
  const shift = ((exponent % 3) + 3) % 3;
  const engExp = exponent - shift;
  const intLen = 1 + shift;

  let engMantissa: string;
  if (sigDigits.length > intLen) {
    engMantissa = `${sigDigits.slice(0, intLen)}.${sigDigits.slice(intLen)}`;
  } else if (sigDigits.length === intLen) {
    engMantissa = sigDigits;
  } else {
    engMantissa = sigDigits.padEnd(intLen, '0');
  }

  return `${sign}${engMantissa} × 10^${engExp}`;
}

function formatExpandedDecimal(
  sign: '' | '-',
  sigDigits: string,
  exponent: number,
  eNotation: string,
): string {
  if (Math.abs(exponent) > MAX_DECIMAL_EXPONENT) {
    return eNotation;
  }

  if (exponent < 0) {
    const leadingZeros = -exponent - 1;
    return `${sign}0.${'0'.repeat(leadingZeros)}${sigDigits}`;
  }

  const intLen = exponent + 1;
  if (intLen < sigDigits.length) {
    return `${sign}${sigDigits.slice(0, intLen)}.${sigDigits.slice(intLen)}`;
  }
  return `${sign}${sigDigits}${'0'.repeat(intLen - sigDigits.length)}`;
}

/**
 * Parses a decimal, E-notation, or x10^ number string and converts it into
 * scientific notation, E-notation, engineering notation, decimal, and sig figs.
 */
export function parseAndConvert(raw: string, targetSigFigs?: number): SciResult | null {
  if (
    targetSigFigs !== undefined &&
    (!Number.isInteger(targetSigFigs) ||
      targetSigFigs < MIN_SIG_FIGS ||
      targetSigFigs > MAX_SIG_FIGS)
  ) {
    return null;
  }

  const parsed = parseInput(raw);
  if (!parsed) return null;

  const combined = parsed.intPart + parsed.fracPart;
  const firstNonZeroIdx = combined.search(/[1-9]/);

  // Zero value: normalize sign to '' and format cleanly with requested sig figs if given.
  if (firstNonZeroIdx === -1) {
    const sigFigs = targetSigFigs ?? 1;
    const mantissa = sigFigs > 1 ? `0.${'0'.repeat(sigFigs - 1)}` : '0';
    return {
      normalizedInput: parsed.normalizedInput,
      sign: '',
      mantissa,
      exponent: 0,
      scientific: `${mantissa} × 10^0`,
      eNotation: `${mantissa}e0`,
      engineering: `${mantissa} × 10^0`,
      decimal: mantissa,
      sigFigs,
      orderOfMagnitude: 0,
    };
  }

  const fromFirstNonZero = combined.slice(firstNonZeroIdx);
  let sigDigits = parsed.hasDecimalPoint
    ? fromFirstNonZero
    : fromFirstNonZero.replace(/0+$/, '');

  let exponent = parsed.intPart.length - 1 - firstNonZeroIdx + parsed.inputExp;

  if (targetSigFigs !== undefined) {
    const rounded = roundSignificantDigits(sigDigits, targetSigFigs);
    sigDigits = rounded.digits;
    exponent += rounded.exponentDelta;
  }

  if (Math.abs(exponent) > MAX_EXPONENT) {
    return null;
  }

  const mantissa = formatMantissa(sigDigits);
  const scientific = `${parsed.sign}${mantissa} × 10^${exponent}`;
  const eNotation = `${parsed.sign}${mantissa}e${exponent}`;
  const engineering = formatEngineering(parsed.sign, sigDigits, exponent);
  const decimal = formatExpandedDecimal(parsed.sign, sigDigits, exponent, eNotation);

  return {
    normalizedInput: parsed.normalizedInput,
    sign: parsed.sign,
    mantissa,
    exponent,
    scientific,
    eNotation,
    engineering,
    decimal,
    sigFigs: sigDigits.length,
    orderOfMagnitude: exponent,
  };
}
