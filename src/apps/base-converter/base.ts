export const MIN_BASE = 2;
export const MAX_BASE = 36;
export const MAX_INPUT_LENGTH = 1024;
export const MAX_BITS = 512;
export const MAX_MAGNITUDE = (1n << BigInt(MAX_BITS)) - 1n;

export const BIT_WIDTHS = [8, 16, 32, 64] as const;
export type BitWidth = (typeof BIT_WIDTHS)[number];

export type BaseErrorCode =
  | 'empty'
  | 'invalidBase'
  | 'invalidDigit'
  | 'tooLong'
  | 'tooLarge';

export type ConvertOptions = {
  customBase?: number;
  groupDigits?: boolean;
  uppercase?: boolean;
};

export type TwosComplementEntry = {
  bits: BitWidth;
  fits: boolean;
  fitsSigned: boolean;
  fitsUnsigned: boolean;
  unsignedDecimal: string;
  signedDecimal: string;
  binary: string;
  binaryGrouped: string;
  hex: string;
  hexPrefixed: string;
};

export type AsciiPreview = {
  code: number;
  char: string;
  isSpace: boolean;
  codePoint: string;
  utf8Hex: string;
};

export type BaseConversionData = {
  value: bigint;
  isNegative: boolean;
  inputBase: number;
  detectedBase: number | null;
  bitLength: number;
  binary: string;
  binaryRaw: string;
  octal: string;
  octalRaw: string;
  decimal: string;
  decimalRaw: string;
  hex: string;
  hexRaw: string;
  customBase: number | null;
  custom: string | null;
  customRaw: string | null;
  twosComplement: TwosComplementEntry[];
  ascii: AsciiPreview | null;
};

export type BaseConversionResult =
  | { ok: true; data: BaseConversionData }
  | { ok: false; error: BaseErrorCode; detail?: string; base?: number };

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

const PREFIX_MAP: Readonly<Record<string, number>> = {
  '0b': 2,
  '0o': 8,
  '0x': 16,
};

function charToDigit(ch: string): number {
  const code = ch.charCodeAt(0);
  if (code >= 48 && code <= 57) return code - 48; // 0-9
  if (code >= 97 && code <= 122) return code - 87; // a-z
  if (code >= 65 && code <= 90) return code - 55; // A-Z
  return -1;
}

export function isValidBase(base: number): boolean {
  return Number.isInteger(base) && base >= MIN_BASE && base <= MAX_BASE;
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

export function formatBigIntInBase(
  value: bigint,
  base: number,
  options: { groupDigits?: boolean; uppercase?: boolean } = {},
): { formatted: string; raw: string } {
  const groupDigits = options.groupDigits ?? true;
  const uppercase = options.uppercase ?? true;
  const negative = value < 0n;
  const absVal = negative ? -value : value;

  let mag = absVal.toString(base);
  if (uppercase) mag = mag.toUpperCase();

  let grouped = mag;
  if (groupDigits) {
    if (base === 2) grouped = groupFromRight(mag, 4, ' ');
    else if (base === 8) grouped = groupFromRight(mag, 3, ' ');
    else if (base === 10) grouped = groupFromRight(mag, 3, ',');
    else grouped = groupFromRight(mag, 4, ' ');
  }

  return {
    raw: negative ? `-${mag}` : mag,
    formatted: negative ? `-${grouped}` : grouped,
  };
}

export function computeBitLength(value: bigint): number {
  const absVal = value < 0n ? -value : value;
  if (absVal === 0n) return 1;
  return absVal.toString(2).length;
}

export function computeTwosComplement(
  value: bigint,
  bits: BitWidth,
  uppercase = true,
): TwosComplementEntry {
  const bigBits = BigInt(bits);
  const modulus = 1n << bigBits;
  const maxUnsigned = modulus - 1n;
  const signBit = 1n << (bigBits - 1n);
  const minSigned = -signBit;
  const maxSigned = signBit - 1n;

  const fitsSigned = value >= minSigned && value <= maxSigned;
  const fitsUnsigned = value >= 0n && value <= maxUnsigned;
  const fits = fitsSigned || fitsUnsigned;

  if (!fits) {
    return {
      bits,
      fits: false,
      fitsSigned: false,
      fitsUnsigned: false,
      unsignedDecimal: '',
      signedDecimal: '',
      binary: '',
      binaryGrouped: '',
      hex: '',
      hexPrefixed: '',
    };
  }

  const rawBits = value & maxUnsigned;
  const unsignedValue = rawBits;
  const signedValue = (rawBits & signBit) !== 0n ? rawBits - modulus : rawBits;
  const binary = rawBits.toString(2).padStart(bits, '0');
  const binaryGrouped = groupFromRight(binary, 4, ' ');
  let hex = rawBits.toString(16).padStart(bits / 4, '0');
  if (uppercase) hex = hex.toUpperCase();

  return {
    bits,
    fits: true,
    fitsSigned,
    fitsUnsigned,
    unsignedDecimal: unsignedValue.toString(10),
    signedDecimal: signedValue.toString(10),
    binary,
    binaryGrouped,
    hex,
    hexPrefixed: `0x${hex}`,
  };
}

export function computeAsciiPreview(value: bigint): AsciiPreview | null {
  if (value < 32n || value > 126n) return null;
  const code = Number(value);
  const hexByte = code.toString(16).toUpperCase().padStart(2, '0');
  return {
    code,
    char: String.fromCodePoint(code),
    isSpace: code === 32,
    codePoint: `U+${hexByte.padStart(4, '0')}`,
    utf8Hex: `0x${hexByte}`,
  };
}

function parseMagnitude(digits: string, base: number): { ok: true; value: bigint } | { ok: false; badChar: string } {
  const bigBase = BigInt(base);
  let acc = 0n;
  for (let i = 0; i < digits.length; i++) {
    const ch = digits[i];
    const d = charToDigit(ch);
    if (d < 0 || d >= base) {
      // Report the whole character, not half of a surrogate pair.
      return { ok: false, badChar: String.fromCodePoint(digits.codePointAt(i)!) };
    }
    acc = acc * bigBase + BigInt(d);
    if (acc > MAX_MAGNITUDE) {
      return { ok: false, badChar: '' };
    }
  }
  return { ok: true, value: acc };
}

export function convertBase(
  input: string,
  inputBase: number,
  options: ConvertOptions = {},
): BaseConversionResult {
  if (!isValidBase(inputBase)) {
    return { ok: false, error: 'invalidBase', detail: String(inputBase) };
  }

  const customBase = options.customBase;
  if (customBase !== undefined && !isValidBase(customBase)) {
    return { ok: false, error: 'invalidBase', detail: String(customBase) };
  }

  if (input.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: 'tooLong', detail: String(MAX_INPUT_LENGTH) };
  }

  // Strip surrounding whitespace, internal spaces, and underscore separators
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

  let effectiveBase = inputBase;
  let detectedBase: number | null = null;

  if (cleaned.length >= 2) {
    const prefix = cleaned.slice(0, 2).toLowerCase();
    const prefixBase = PREFIX_MAP[prefix];
    if (prefixBase !== undefined) {
      if (inputBase === prefixBase) {
        cleaned = cleaned.slice(2);
      } else if (inputBase === 10) {
        // Gracefully detect 0b/0o/0x when pasted into the decimal input box
        effectiveBase = prefixBase;
        detectedBase = prefixBase;
        cleaned = cleaned.slice(2);
      }
    }
  }

  // Strip grouping commas only for decimal numbers
  if (effectiveBase === 10) {
    cleaned = cleaned.replace(/,/g, '');
  }

  if (!cleaned) {
    return { ok: false, error: 'empty' };
  }

  const parsed = parseMagnitude(cleaned, effectiveBase);
  if (!parsed.ok) {
    if (!parsed.badChar) {
      return { ok: false, error: 'tooLarge', detail: String(MAX_BITS) };
    }
    return {
      ok: false,
      error: 'invalidDigit',
      detail: parsed.badChar,
      base: effectiveBase,
    };
  }

  const value = isNegative && parsed.value !== 0n ? -parsed.value : parsed.value;
  const fmtOpts = {
    groupDigits: options.groupDigits ?? true,
    uppercase: options.uppercase ?? true,
  };

  const bin = formatBigIntInBase(value, 2, fmtOpts);
  const oct = formatBigIntInBase(value, 8, fmtOpts);
  const dec = formatBigIntInBase(value, 10, fmtOpts);
  const hex = formatBigIntInBase(value, 16, fmtOpts);
  const custom =
    customBase !== undefined ? formatBigIntInBase(value, customBase, fmtOpts) : null;

  const twosComplement = BIT_WIDTHS.map((bits) =>
    computeTwosComplement(value, bits, fmtOpts.uppercase),
  );

  return {
    ok: true,
    data: {
      value,
      isNegative: value < 0n,
      inputBase: effectiveBase,
      detectedBase,
      bitLength: computeBitLength(value),
      binary: bin.formatted,
      binaryRaw: bin.raw,
      octal: oct.formatted,
      octalRaw: oct.raw,
      decimal: dec.formatted,
      decimalRaw: dec.raw,
      hex: hex.formatted,
      hexRaw: hex.raw,
      customBase: customBase ?? null,
      custom: custom ? custom.formatted : null,
      customRaw: custom ? custom.raw : null,
      twosComplement,
      ascii: computeAsciiPreview(value),
    },
  };
}

export function getAllowedDigits(base: number): string {
  if (!isValidBase(base)) return '';
  return DIGITS.slice(0, base).toUpperCase();
}

export function formatError(
  ui: Record<string, string>,
  failure: Extract<BaseConversionResult, { ok: false }>,
): string {
  const { error, detail, base } = failure;
  switch (error) {
    case 'empty':
      return ui.errorEmpty;
    case 'invalidBase':
      return ui.errorInvalidBase;
    case 'invalidDigit': {
      // Replacer functions keep a typed "$" from being read as a replacement pattern.
      const digit = ui.invalidDigitDetail
        .replace('{base}', () => String(base))
        .replace('{digit}', () => detail ?? '');
      return ui.errorInvalidDigit.replace('{detail}', () => digit);
    }
    case 'tooLong':
      return ui.errorTooLong.replace('{max}', detail ?? String(MAX_INPUT_LENGTH));
    case 'tooLarge':
      return ui.errorTooLarge.replace('{max}', detail ?? String(MAX_BITS));
  }
}
