export type SpellMode = 'cardinal' | 'check' | 'currency' | 'ordinal';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD';
export type CaseMode = 'sentence' | 'title' | 'lower' | 'upper';
export type SpellWarning = 'rounded' | 'truncated' | 'decimals_ignored' | 'negative_check';
export type SpellError = 'empty' | 'invalid' | 'too_large';

export interface CurrencyInfo {
  code: CurrencyCode;
  symbol: string;
  singular: string;
  plural: string;
  subSingular: string;
  subPlural: string;
}

export const CURRENCIES: Readonly<Record<CurrencyCode, CurrencyInfo>> = {
  USD: {
    code: 'USD',
    symbol: '$',
    singular: 'dollar',
    plural: 'dollars',
    subSingular: 'cent',
    subPlural: 'cents',
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    singular: 'euro',
    plural: 'euros',
    subSingular: 'cent',
    subPlural: 'cents',
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    singular: 'pound',
    plural: 'pounds',
    subSingular: 'penny',
    subPlural: 'pence',
  },
  CAD: {
    code: 'CAD',
    symbol: 'CA$',
    singular: 'dollar',
    plural: 'dollars',
    subSingular: 'cent',
    subPlural: 'cents',
  },
  AUD: {
    code: 'AUD',
    symbol: 'A$',
    singular: 'dollar',
    plural: 'dollars',
    subSingular: 'cent',
    subPlural: 'cents',
  },
};

export const CURRENCY_CODES: readonly CurrencyCode[] = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'];

export const MAX_INTEGER = 10n ** 39n - 1n; // 999 undecillion...

export interface SpellOptions {
  mode?: SpellMode;
  currency?: CurrencyCode;
  casing?: CaseMode;
  useAnd?: boolean;
  addOnly?: boolean;
  addGuard?: boolean;
  roundDecimals?: boolean;
}

export interface ParsedNumber {
  negative: boolean;
  integer: bigint;
  integerStr: string;
  fractionStr: string;
  detectedSymbol: string | null;
}

export type SpellResult =
  | {
      ok: true;
      text: string;
      rawLower: string;
      numericFormatted: string;
      currencySymbol: string;
      currencyCode: CurrencyCode;
      integerDigits: string;
      cents: string;
      isNegative: boolean;
      ordinalShort: string;
      wordCount: number;
      charCount: number;
      warnings: SpellWarning[];
    }
  | {
      ok: false;
      error: SpellError;
    };

const ONES = [
  '',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
] as const;

const TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
] as const;

const SCALES = [
  '',
  'thousand',
  'million',
  'billion',
  'trillion',
  'quadrillion',
  'quintillion',
  'sextillion',
  'septillion',
  'octillion',
  'nonillion',
  'decillion',
  'undecillion',
] as const;

const ORDINAL_WORDS: Readonly<Record<string, string>> = {
  zero: 'zeroth',
  one: 'first',
  two: 'second',
  three: 'third',
  four: 'fourth',
  five: 'fifth',
  six: 'sixth',
  seven: 'seventh',
  eight: 'eighth',
  nine: 'ninth',
  ten: 'tenth',
  eleven: 'eleventh',
  twelve: 'twelfth',
  twenty: 'twentieth',
  thirty: 'thirtieth',
  forty: 'fortieth',
  fifty: 'fiftieth',
  sixty: 'sixtieth',
  seventy: 'seventieth',
  eighty: 'eightieth',
  ninety: 'ninetieth',
};

const DIGIT_WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
] as const;

const TITLE_MINOR_WORDS = new Set(['and']);

function chunkToWords(n: number, useAnd: boolean): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;

  if (hundreds > 0) {
    parts.push(`${ONES[hundreds]} hundred`);
    if (rem > 0 && useAnd) {
      parts.push('and');
    }
  }

  if (rem > 0) {
    if (rem < 20) {
      parts.push(ONES[rem]);
    } else {
      const ten = Math.floor(rem / 10);
      const one = rem % 10;
      parts.push(one > 0 ? `${TENS[ten]}-${ONES[one]}` : TENS[ten]);
    }
  }

  return parts.join(' ');
}

export function integerToWords(value: bigint, useAnd = false): string {
  if (value < 0n) {
    return `minus ${integerToWords(-value, useAnd)}`;
  }
  if (value === 0n) {
    return 'zero';
  }
  if (value > MAX_INTEGER) {
    throw new RangeError('Number exceeds maximum supported limit (10^39 - 1).');
  }

  const chunks: number[] = [];
  let remaining = value;
  while (remaining > 0n) {
    chunks.push(Number(remaining % 1000n));
    remaining /= 1000n;
  }

  const parts: string[] = [];
  for (let i = chunks.length - 1; i >= 0; i--) {
    const chunk = chunks[i];
    if (chunk === 0) continue;

    // British English inserts "and" before a final chunk < 100 when larger scale groups precede it.
    if (useAnd && i === 0 && chunk < 100 && parts.length > 0) {
      parts.push('and');
    }

    const words = chunkToWords(chunk, useAnd);
    const scale = SCALES[i];
    parts.push(scale ? `${words} ${scale}` : words);
  }

  return parts.join(' ');
}

function toOrdinalPhrase(cardinal: string): string {
  const match = cardinal.match(/([a-z]+)$/i);
  if (!match) return cardinal;
  const lastWord = match[1].toLowerCase();
  const prefix = cardinal.slice(0, cardinal.length - lastWord.length);

  if (ORDINAL_WORDS[lastWord]) {
    return prefix + ORDINAL_WORDS[lastWord];
  }
  if (lastWord.endsWith('y')) {
    return prefix + lastWord.slice(0, -1) + 'ieth';
  }
  return prefix + lastWord + 'th';
}

export function ordinalSuffix(value: bigint): string {
  const abs = value < 0n ? -value : value;
  const lastTwo = Number(abs % 100n);
  if (lastTwo >= 11 && lastTwo <= 13) return 'th';
  const lastOne = Number(abs % 10n);
  if (lastOne === 1) return 'st';
  if (lastOne === 2) return 'nd';
  if (lastOne === 3) return 'rd';
  return 'th';
}

export function formatWithCommas(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function applyCasing(text: string, casing: CaseMode): string {
  const lower = text.toLowerCase();
  switch (casing) {
    case 'lower':
      return lower;
    case 'upper':
      return lower.toUpperCase();
    case 'sentence':
      return lower.replace(/[a-z]/, (ch) => ch.toUpperCase());
    case 'title': {
      let wordIndex = 0;
      return lower.replace(/[a-z]+(?:-[a-z]+)*/g, (token) => {
        const isFirst = wordIndex === 0;
        wordIndex++;
        if (!isFirst && TITLE_MINOR_WORDS.has(token)) {
          return token;
        }
        return token
          .split('-')
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join('-');
      });
    }
  }
}

export function parseNumericInput(
  raw: string,
): { ok: true; value: ParsedNumber } | { ok: false; error: SpellError } {
  let s = raw.trim();
  if (!s) return { ok: false, error: 'empty' };

  let negative = false;
  let detectedSymbol: string | null = null;

  // Strip optional leading minus sign and/or currency symbol in either order.
  for (let i = 0; i < 2; i++) {
    s = s.trimStart();
    if (!negative && s.startsWith('-')) {
      negative = true;
      s = s.slice(1);
    } else if (!negative && s.startsWith('+')) {
      s = s.slice(1);
    } else if (
      !detectedSymbol &&
      (s.startsWith('$') || s.startsWith('€') || s.startsWith('£'))
    ) {
      detectedSymbol = s[0];
      s = s.slice(1);
    }
  }

  // Strip commas and internal spaces used as thousands separators.
  const compact = s.replace(/[,\s]/g, '');
  if (!compact) return { ok: false, error: 'invalid' };

  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(compact)) {
    return { ok: false, error: 'invalid' };
  }

  const dotIdx = compact.indexOf('.');
  const rawInt = dotIdx === -1 ? compact : compact.slice(0, dotIdx);
  const fractionStr = dotIdx === -1 ? '' : compact.slice(dotIdx + 1);

  const integerStr = rawInt.replace(/^0+/, '') || '0';
  const integer = BigInt(integerStr);

  if (integer > MAX_INTEGER) {
    return { ok: false, error: 'too_large' };
  }

  const isZero = integer === 0n && /^0*$/.test(fractionStr);
  return {
    ok: true,
    value: {
      negative: negative && !isZero,
      integer,
      integerStr,
      fractionStr,
      detectedSymbol,
    },
  };
}

function resolveCents(
  integer: bigint,
  fractionStr: string,
  roundDecimals: boolean,
):
  | { ok: true; integer: bigint; cents: number; centsStr: string; warning?: SpellWarning }
  | { ok: false; error: SpellError } {
  if (fractionStr.length <= 2) {
    const padded = fractionStr.padEnd(2, '0');
    return {
      ok: true,
      integer,
      cents: Number(padded),
      centsStr: padded,
    };
  }

  const firstTwo = Number(fractionStr.slice(0, 2));
  const rest = fractionStr.slice(2);
  const hasNonZeroRest = /[1-9]/.test(rest);

  if (!roundDecimals) {
    return {
      ok: true,
      integer,
      cents: firstTwo,
      centsStr: String(firstTwo).padStart(2, '0'),
      warning: hasNonZeroRest ? 'truncated' : undefined,
    };
  }

  const roundUp = Number(rest[0]) >= 5;
  let totalCents = integer * 100n + BigInt(firstTwo);
  if (roundUp) {
    totalCents += 1n;
  }
  const roundedInt = totalCents / 100n;
  const roundedCents = Number(totalCents % 100n);

  if (roundedInt > MAX_INTEGER) {
    return { ok: false, error: 'too_large' };
  }

  return {
    ok: true,
    integer: roundedInt,
    cents: roundedCents,
    centsStr: String(roundedCents).padStart(2, '0'),
    warning: hasNonZeroRest ? 'rounded' : undefined,
  };
}

function countWords(text: string): number {
  const tokens = text
    .trim()
    .split(/\s+/)
    .filter((t) => /[a-z0-9]/i.test(t));
  return tokens.length;
}

export function spellNumber(rawInput: string, options: SpellOptions = {}): SpellResult {
  const mode: SpellMode = options.mode ?? 'check';
  const currencyCode: CurrencyCode = options.currency ?? 'USD';
  const casing: CaseMode = options.casing ?? 'sentence';
  const useAnd = options.useAnd ?? false;
  const addOnly = options.addOnly ?? false;
  const addGuard = options.addGuard ?? false;
  const roundDecimals = options.roundDecimals ?? true;

  const parsedRes = parseNumericInput(rawInput);
  if (!parsedRes.ok) {
    return parsedRes;
  }

  const parsed = parsedRes.value;
  const curr = CURRENCIES[currencyCode];
  const warnings: SpellWarning[] = [];

  let rawLower = '';
  let displayInt = parsed.integer;
  let displayCentsStr = parsed.fractionStr.padEnd(2, '0').slice(0, 2);
  let displayFracForNumber = parsed.fractionStr;
  let isNegative = parsed.negative;

  if (mode === 'cardinal') {
    const intWords = integerToWords(parsed.integer, useAnd);
    const prefix = parsed.negative ? 'minus ' : '';
    if (parsed.fractionStr.length > 0) {
      const decimalWords = Array.from(parsed.fractionStr)
        .map((d) => DIGIT_WORDS[Number(d)])
        .join(' ');
      rawLower = `${prefix}${intWords} point ${decimalWords}`;
    } else {
      rawLower = `${prefix}${intWords}`;
    }
  } else if (mode === 'ordinal') {
    if (parsed.fractionStr.length > 0) {
      warnings.push('decimals_ignored');
    }
    const base = integerToWords(parsed.integer, useAnd);
    const ord = toOrdinalPhrase(base);
    isNegative = parsed.negative && parsed.integer !== 0n;
    rawLower = isNegative ? `minus ${ord}` : ord;
    displayFracForNumber = '';
    displayCentsStr = '00';
  } else {
    const resolved = resolveCents(parsed.integer, parsed.fractionStr, roundDecimals);
    if (!resolved.ok) {
      return resolved;
    }
    if (resolved.warning) {
      warnings.push(resolved.warning);
    }

    displayInt = resolved.integer;
    displayCentsStr = resolved.centsStr;
    displayFracForNumber = resolved.centsStr;

    const isResolvedZero = resolved.integer === 0n && resolved.cents === 0;
    isNegative = parsed.negative && !isResolvedZero;
    const prefix = isNegative ? 'minus ' : '';

    if (mode === 'check') {
      if (isNegative) {
        warnings.push('negative_check');
      }
      const intWords = integerToWords(resolved.integer, useAnd);
      const unit = resolved.integer === 1n && resolved.cents === 0 ? curr.singular : curr.plural;
      const onlySuffix = addOnly ? ' only' : '';
      rawLower = `${prefix}${intWords} and ${resolved.centsStr}/100 ${unit}${onlySuffix}`;
    } else {
      // currency mode
      const intWords = integerToWords(resolved.integer, useAnd);
      const mainUnit = resolved.integer === 1n ? curr.singular : curr.plural;
      const onlySuffix = addOnly ? ' only' : '';

      if (resolved.cents === 0) {
        rawLower = `${prefix}${intWords} ${mainUnit}${onlySuffix}`;
      } else {
        const subWords = integerToWords(BigInt(resolved.cents), useAnd);
        const subUnit = resolved.cents === 1 ? curr.subSingular : curr.subPlural;
        rawLower = `${prefix}${intWords} ${mainUnit} and ${subWords} ${subUnit}${onlySuffix}`;
      }
    }
  }

  let text = applyCasing(rawLower, casing);
  if (mode === 'check' && addGuard) {
    text = `${text} *****`;
  }

  const formattedInt = formatWithCommas(displayInt.toString());
  const signPrefix = isNegative ? '-' : '';
  const numericBody =
    displayFracForNumber.length > 0 ? `${formattedInt}.${displayFracForNumber}` : formattedInt;
  const numericFormatted =
    mode === 'check' || mode === 'currency'
      ? `${signPrefix}${curr.symbol}${numericBody}`
      : `${signPrefix}${numericBody}`;

  const ordShort = `${isNegative ? '-' : ''}${formattedInt}${ordinalSuffix(displayInt)}`;

  return {
    ok: true,
    text,
    rawLower,
    numericFormatted,
    currencySymbol: curr.symbol,
    currencyCode,
    integerDigits: displayInt.toString(),
    cents: displayCentsStr,
    isNegative,
    ordinalShort: ordShort,
    wordCount: countWords(text),
    charCount: text.length,
    warnings,
  };
}
