export const MIN_N = 0;
export const MAX_N = 500;
export const SCIENTIFIC_THRESHOLD = 10n ** 15n;

export type ValidationField = 'n' | 'r';

export type ValidationErrorCode =
  | 'empty'
  | 'invalid_number'
  | 'not_integer'
  | 'n_negative'
  | 'n_too_large'
  | 'r_negative'
  | 'r_greater_than_n';

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: ValidationErrorCode; field: ValidationField };

export type PresetId = 'lottery' | 'poker' | 'podium' | 'pin';

export type CombinatoricsPreset = {
  id: PresetId;
  n: number;
  r: number;
  labelKey: 'presetLottery' | 'presetPoker' | 'presetPodium' | 'presetPin';
};

export const COMBINATORICS_PRESETS: readonly CombinatoricsPreset[] = [
  { id: 'lottery', n: 49, r: 6, labelKey: 'presetLottery' },
  { id: 'poker', n: 52, r: 5, labelKey: 'presetPoker' },
  { id: 'podium', n: 10, r: 3, labelKey: 'presetPodium' },
  { id: 'pin', n: 10, r: 4, labelKey: 'presetPin' },
];

export const DEFAULT_N = 52;
export const DEFAULT_R = 5;

export type FormattedBigInt = {
  raw: bigint;
  exact: string;
  scientific: string | null;
  display: string;
  isScientific: boolean;
  digits: number;
  oddsPercent: string;
};

export type StepBreakdown = {
  formula: string;
  substituted: string;
  reducedExpression: string;
  numeratorExact: string;
  numeratorDisplay: string;
  denominatorExact: string | null;
  denominatorDisplay: string | null;
  resultDisplay: string;
  /** The numerator and denominator as exact integers, for locale-aware display. */
  numeratorValue: bigint;
  denominatorValue: bigint | null;
};

export type CombinatoricsResult = {
  n: number;
  r: number;
  nMinusR: number;
  combinations: FormattedBigInt;
  permutations: FormattedBigInt;
  combinationsWithRepetition: FormattedBigInt;
  permutationsWithRepetition: FormattedBigInt;
  nFactorial: FormattedBigInt;
  rFactorial: FormattedBigInt;
  nMinusRFactorial: FormattedBigInt;
  steps: {
    combinations: StepBreakdown;
    permutations: StepBreakdown;
    combinationsWithRepetition: StepBreakdown;
    permutationsWithRepetition: StepBreakdown;
  };
};

const INTEGER_PATTERN = /^[+-]?\d+$/;
const NUMBER_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
// A comma, underscore or space counts as digit grouping only before a full group of three.
const GROUPED_PATTERN = /^[+-]?[1-9]\d{0,2}(?:[,_\s]\d{3})+$/;

export function parseIntegerInput(raw: string, field: ValidationField): Result<number> {
  const text = raw.trim();
  // "3,5" is a decimal in many locales, so it must not be read as 35.
  const trimmed = GROUPED_PATTERN.test(text) ? text.replace(/[,_\s]/g, '') : text;
  if (!trimmed) {
    return { ok: false, error: 'empty', field };
  }
  if (!INTEGER_PATTERN.test(trimmed)) {
    const dotted = trimmed.replace(',', '.');
    if (NUMBER_PATTERN.test(dotted) && Number.isFinite(Number(dotted))) {
      return { ok: false, error: 'not_integer', field };
    }
    return { ok: false, error: 'invalid_number', field };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value)) {
    if (trimmed.startsWith('-')) {
      return { ok: false, error: field === 'n' ? 'n_negative' : 'r_negative', field };
    }
    return { ok: false, error: field === 'n' ? 'n_too_large' : 'r_greater_than_n', field };
  }
  if (field === 'n') {
    if (value < MIN_N) return { ok: false, error: 'n_negative', field: 'n' };
    if (value > MAX_N) return { ok: false, error: 'n_too_large', field: 'n' };
  } else {
    if (value < 0) return { ok: false, error: 'r_negative', field: 'r' };
  }
  return { ok: true, value };
}

export function validatePair(n: number, r: number): Result<{ n: number; r: number }> {
  if (typeof n !== 'number' || Number.isNaN(n) || !Number.isFinite(n)) {
    return { ok: false, error: 'invalid_number', field: 'n' };
  }
  if (!Number.isInteger(n)) {
    return { ok: false, error: 'not_integer', field: 'n' };
  }
  if (n < MIN_N) {
    return { ok: false, error: 'n_negative', field: 'n' };
  }
  if (n > MAX_N) {
    return { ok: false, error: 'n_too_large', field: 'n' };
  }

  if (typeof r !== 'number' || Number.isNaN(r) || !Number.isFinite(r)) {
    return { ok: false, error: 'invalid_number', field: 'r' };
  }
  if (!Number.isInteger(r)) {
    return { ok: false, error: 'not_integer', field: 'r' };
  }
  if (r < 0) {
    return { ok: false, error: 'r_negative', field: 'r' };
  }
  if (r > n) {
    return { ok: false, error: 'r_greater_than_n', field: 'r' };
  }
  return { ok: true, value: { n, r } };
}

export function parseAndValidateInputs(
  nRaw: string,
  rRaw: string,
): Result<{ n: number; r: number }> {
  const parsedN = parseIntegerInput(nRaw, 'n');
  if (!parsedN.ok) return parsedN;
  const parsedR = parseIntegerInput(rRaw, 'r');
  if (!parsedR.ok) return parsedR;
  return validatePair(parsedN.value, parsedR.value);
}

export function factorialBigInt(n: number): bigint {
  let result = 1n;
  for (let i = 2n; i <= BigInt(n); i++) {
    result *= i;
  }
  return result;
}

export function productRangeBigInt(start: number, count: number): bigint {
  if (count <= 0) return 1n;
  let result = 1n;
  for (let i = 0; i < count; i++) {
    result *= BigInt(start - i);
  }
  return result;
}

export function nCrBigInt(n: number, r: number): bigint {
  if (r < 0 || r > n) return 0n;
  const k = Math.min(r, n - r);
  if (k === 0) return 1n;
  let result = 1n;
  for (let i = 1; i <= k; i++) {
    result = (result * BigInt(n - k + i)) / BigInt(i);
  }
  return result;
}

export function nPrBigInt(n: number, r: number): bigint {
  if (r < 0 || r > n) return 0n;
  if (r === 0) return 1n;
  return productRangeBigInt(n, r);
}

export function combinationsWithRepetitionBigInt(n: number, r: number): bigint {
  if (n === 0 && r === 0) return 1n;
  if (n <= 0 || r < 0) return 0n;
  return nCrBigInt(n + r - 1, r);
}

export function permutationsWithRepetitionBigInt(n: number, r: number): bigint {
  if (r === 0) return 1n;
  if (n === 0) return 0n;
  return BigInt(n) ** BigInt(r);
}

export function formatExactBigInt(value: bigint): string {
  const neg = value < 0n;
  const digits = (neg ? -value : value).toString();
  let grouped = '';
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) {
      grouped += ',';
    }
    grouped += digits[i];
  }
  return neg ? `-${grouped}` : grouped;
}

export function formatScientificBigInt(value: bigint, decimals = 6): string {
  if (value === 0n) return '0';
  const neg = value < 0n;
  const abs = neg ? -value : value;
  const digits = abs.toString();
  const exp = digits.length - 1;

  if (digits.length <= decimals + 1) {
    const padded = digits.padEnd(decimals + 1, '0');
    const trimmed = padded.slice(1).replace(/0+$/, '');
    const mantissa = trimmed ? `${padded[0]}.${trimmed}` : padded[0];
    return `${neg ? '-' : ''}${mantissa} × 10^${exp}`;
  }

  const keepLen = decimals + 1;
  const lead = BigInt(digits.slice(0, keepLen));
  const nextDigit = Number(digits[keepLen]);
  let rounded = nextDigit >= 5 ? lead + 1n : lead;
  let finalExp = exp;

  if (rounded >= 10n ** BigInt(keepLen)) {
    rounded /= 10n;
    finalExp += 1;
  }

  const rStr = rounded.toString();
  const frac = rStr.slice(1).replace(/0+$/, '');
  const mantissa = frac ? `${rStr[0]}.${frac}` : rStr[0];
  return `${neg ? '-' : ''}${mantissa} × 10^${finalExp}`;
}

export function formatReciprocalPercent(count: bigint): string {
  if (count <= 0n) return '0%';
  if (count === 1n) return '100%';

  if (count <= 1_000_000n) {
    const scaled = (100n * 1_000_000n + count / 2n) / count;
    const whole = scaled / 1_000_000n;
    const frac = (scaled % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
    return frac ? `${whole}.${frac}%` : `${whole}%`;
  }

  // Compute 100 / count in exact BigInt scientific notation with 4 decimal places.
  const digits = count.toString().length;
  // Find integer exponent k such that 1 <= (100 / count) * 10^k < 10.
  const powTen = 10n ** BigInt(digits + 4);
  const ratioScaled = (100n * powTen + count / 2n) / count;
  const rStr = ratioScaled.toString();
  // Leading position shifts from (digits + 4) places.
  let exp = rStr.length - 1 - (digits + 4);
  const lead = BigInt(rStr.slice(0, 5));
  const nextDigit = rStr.length > 5 ? Number(rStr[5]) : 0;
  let rounded = nextDigit >= 5 ? lead + 1n : lead;
  if (rounded >= 100_000n) {
    rounded /= 10n;
    exp += 1;
  }
  const roundedStr = rounded.toString().padStart(5, '0');
  const frac = roundedStr.slice(1).replace(/0+$/, '');
  const mantissa = frac ? `${roundedStr[0]}.${frac}` : roundedStr[0];
  return `${mantissa} × 10^${exp}%`;
}

export function formatBigIntValue(
  value: bigint,
  threshold: bigint = SCIENTIFIC_THRESHOLD,
): FormattedBigInt {
  const digits = (value < 0n ? -value : value).toString().length;
  const isScientific = value > threshold || -value > threshold;
  const exact = formatExactBigInt(value);
  const scientific = isScientific ? formatScientificBigInt(value) : null;
  const display = scientific ?? exact;
  return {
    raw: value,
    exact,
    scientific,
    display,
    isScientific,
    digits,
    oddsPercent: formatReciprocalPercent(value),
  };
}

function formatDescendingFactors(start: number, count: number, maxShown = 6): string {
  if (count <= 0) return '1';
  if (count === 1) return String(start);
  if (count <= maxShown) {
    const terms: string[] = [];
    for (let i = 0; i < count; i++) {
      terms.push(String(start - i));
    }
    return terms.join(' × ');
  }
  const head = [start, start - 1, start - 2].map(String);
  const end = [start - count + 2, start - count + 1].map(String);
  return `${head.join(' × ')} × … × ${end.join(' × ')}`;
}

function formatRepeatedFactor(base: number, exponent: number, maxShown = 6): string {
  if (exponent <= 0) return '1';
  if (exponent === 1) return String(base);
  if (exponent <= maxShown) {
    return Array.from({ length: exponent }, () => String(base)).join(' × ');
  }
  return `${base} × ${base} × … × ${base} (${exponent})`;
}

export function formatCompactProduct(value: bigint): string {
  return value > SCIENTIFIC_THRESHOLD ? formatScientificBigInt(value) : formatExactBigInt(value);
}

function buildCombinationSteps(
  n: number,
  r: number,
  result: FormattedBigInt,
): StepBreakdown {
  const k = Math.min(r, n - r);
  const numerator = productRangeBigInt(n, k);
  const denominator = factorialBigInt(k);
  const diff = n - r;

  const numFactors = formatDescendingFactors(n, k);
  const denFactors = formatDescendingFactors(k, k);

  return {
    formula: 'C(n, r) = n! / (r! × (n − r)!)',
    numeratorValue: numerator,
    denominatorValue: denominator,
    substituted: `C(${n}, ${r}) = ${n}! / (${r}! × ${diff}!)`,
    reducedExpression: k === 0 ? '1 / 1' : `(${numFactors}) / (${denFactors})`,
    numeratorExact: formatExactBigInt(numerator),
    numeratorDisplay: formatCompactProduct(numerator),
    denominatorExact: formatExactBigInt(denominator),
    denominatorDisplay: formatCompactProduct(denominator),
    resultDisplay: result.display,
  };
}

function buildPermutationSteps(
  n: number,
  r: number,
  result: FormattedBigInt,
): StepBreakdown {
  const diff = n - r;
  const factors = formatDescendingFactors(n, r);

  return {
    formula: 'P(n, r) = n! / (n − r)!',
    numeratorValue: result.raw,
    denominatorValue: null,
    substituted: `P(${n}, ${r}) = ${n}! / ${diff}!`,
    reducedExpression: r === 0 ? '1' : factors,
    numeratorExact: result.exact,
    numeratorDisplay: result.display,
    denominatorExact: null,
    denominatorDisplay: null,
    resultDisplay: result.display,
  };
}

function buildCombRepSteps(
  n: number,
  r: number,
  result: FormattedBigInt,
): StepBreakdown {
  if (n === 0 && r === 0) {
    return {
      formula: 'C_rep(n, r) = C(n + r − 1, r)',
      numeratorValue: 1n,
      denominatorValue: null,
      substituted: 'C_rep(0, 0) = 1',
      reducedExpression: '1',
      numeratorExact: '1',
      numeratorDisplay: '1',
      denominatorExact: null,
      denominatorDisplay: null,
      resultDisplay: result.display,
    };
  }
  const top = n + r - 1;
  const k = Math.min(r, n - 1);
  const numerator = productRangeBigInt(top, k);
  const denominator = factorialBigInt(k);

  return {
    formula: 'C_rep(n, r) = C(n + r − 1, r) = (n + r − 1)! / (r! × (n − 1)!)',
    numeratorValue: numerator,
    denominatorValue: denominator,
    substituted: `C_rep(${n}, ${r}) = C(${top}, ${r}) = ${top}! / (${r}! × ${n - 1}!)`,
    reducedExpression:
      k === 0
        ? '1 / 1'
        : `(${formatDescendingFactors(top, k)}) / (${formatDescendingFactors(k, k)})`,
    numeratorExact: formatExactBigInt(numerator),
    numeratorDisplay: formatCompactProduct(numerator),
    denominatorExact: formatExactBigInt(denominator),
    denominatorDisplay: formatCompactProduct(denominator),
    resultDisplay: result.display,
  };
}

function buildPermRepSteps(
  n: number,
  r: number,
  result: FormattedBigInt,
): StepBreakdown {
  return {
    formula: 'P_rep(n, r) = n^r',
    numeratorValue: result.raw,
    denominatorValue: null,
    substituted: `P_rep(${n}, ${r}) = ${n}^${r}`,
    reducedExpression: r === 0 ? '1' : formatRepeatedFactor(n, r),
    numeratorExact: result.exact,
    numeratorDisplay: result.display,
    denominatorExact: null,
    denominatorDisplay: null,
    resultDisplay: result.display,
  };
}

export function calculateCombinatorics(n: number, r: number): Result<CombinatoricsResult> {
  const valid = validatePair(n, r);
  if (!valid.ok) return valid;

  const combRaw = nCrBigInt(n, r);
  const permRaw = nPrBigInt(n, r);
  const combRepRaw = combinationsWithRepetitionBigInt(n, r);
  const permRepRaw = permutationsWithRepetitionBigInt(n, r);

  const combinations = formatBigIntValue(combRaw);
  const permutations = formatBigIntValue(permRaw);
  const combinationsWithRepetition = formatBigIntValue(combRepRaw);
  const permutationsWithRepetition = formatBigIntValue(permRepRaw);

  const nFactorial = formatBigIntValue(factorialBigInt(n));
  const rFactorial = formatBigIntValue(factorialBigInt(r));
  const nMinusRFactorial = formatBigIntValue(factorialBigInt(n - r));

  return {
    ok: true,
    value: {
      n,
      r,
      nMinusR: n - r,
      combinations,
      permutations,
      combinationsWithRepetition,
      permutationsWithRepetition,
      nFactorial,
      rFactorial,
      nMinusRFactorial,
      steps: {
        combinations: buildCombinationSteps(n, r, combinations),
        permutations: buildPermutationSteps(n, r, permutations),
        combinationsWithRepetition: buildCombRepSteps(n, r, combinationsWithRepetition),
        permutationsWithRepetition: buildPermRepSteps(n, r, permutationsWithRepetition),
      },
    },
  };
}

/** The decimal separator of a locale's number format ('.' when unknown). */
export function decimalSeparator(code: string): string {
  try {
    return (
      new Intl.NumberFormat(code).formatToParts(1.5).find((part) => part.type === 'decimal')?.value ??
      '.'
    );
  } catch {
    return '.';
  }
}

export type LocalizedValue = {
  /** Exact integer with the locale's digit grouping. */
  exact: string;
  /** Exact integer, or scientific notation above 10^15, with the locale's decimal separator. */
  display: string;
  /** Odds as a percentage, with the locale's decimal separator. */
  oddsPercent: string;
};

/**
 * Shows a formatted count with the locale's digit grouping and decimal separator. The raw digits
 * that Copy uses are not changed.
 */
export function localizeFormatted(formatted: FormattedBigInt, code: string): LocalizedValue {
  let exact: string;
  try {
    exact = new Intl.NumberFormat(code).format(formatted.raw);
  } catch {
    exact = formatted.exact;
  }
  const decimal = decimalSeparator(code);
  const swap = (text: string) => (decimal === '.' ? text : text.replace('.', decimal));
  return {
    exact,
    display: formatted.scientific === null ? exact : swap(formatted.scientific),
    oddsPercent: swap(formatted.oddsPercent),
  };
}

/** The localized display of a plain integer, such as a step's numerator. */
export function localizeBigInt(value: bigint, code: string): LocalizedValue {
  return localizeFormatted(formatBigIntValue(value), code);
}

/** One short line with the two main counts, for the status region that screen readers announce. */
export function resultStatusLine(result: CombinatoricsResult, code: string): string {
  const { n, r, combinations, permutations } = result;
  const show = (data: FormattedBigInt) => localizeFormatted(data, code).display;
  return `C(${n}, ${r}) = ${show(combinations)} · P(${n}, ${r}) = ${show(permutations)}`;
}
