import { getLocale, type LocaleId } from '../../lib/i18n/locales.ts';

export type CalculatorMode = 'factorize' | 'gcd-lcm';

export type FactorizeErrorCode =
  | 'empty'
  | 'invalid_integer'
  | 'too_small'
  | 'too_large';

export type GcdLcmErrorCode =
  | 'empty'
  | 'invalid_token'
  | 'zero_not_allowed'
  | 'value_too_large'
  | 'too_few_numbers'
  | 'too_many_numbers';

export type Result<T, E extends string> =
  | { ok: true; value: T }
  | { ok: false; error: E; detail?: string };

export type PrimeFactor = {
  prime: bigint;
  exponent: number;
};

export type DivisionStep = {
  dividend: bigint;
  divisor: bigint;
  quotient: bigint;
};

export type AliquotType = 'perfect' | 'abundant' | 'deficient';

export type FactorizationResult = {
  n: bigint;
  isPrime: boolean;
  factors: PrimeFactor[];
  exponential: string;
  caret: string;
  expanded: string;
  divisionSteps: DivisionStep[];
  divisorCount: bigint;
  divisors: bigint[];
  divisorsTruncated: boolean;
  sumOfDivisors: bigint;
  properDivisorSum: bigint;
  eulerTotient: bigint;
  aliquotType: AliquotType;
};

export type EuclideanStep = {
  a: bigint;
  b: bigint;
  quotient: bigint;
  remainder: bigint;
};

export type EuclideanStage = {
  left: bigint;
  right: bigint;
  gcd: bigint;
  lcm: bigint;
  steps: EuclideanStep[];
};

export type GcdLcmItem = {
  value: bigint;
  isOne: boolean;
  tooLargeToFactor: boolean;
  isPrime: boolean | null;
  factors: PrimeFactor[] | null;
  exponential: string | null;
  caret: string | null;
};

export type GcdLcmResult = {
  values: bigint[];
  gcd: bigint;
  lcm: bigint;
  isCoprime: boolean;
  items: GcdLcmItem[];
  euclideanStages: EuclideanStage[];
  factorGcdExpression: string | null;
  factorLcmExpression: string | null;
};

export type PresetItem = {
  id: string;
  mode: CalculatorMode;
  input: string;
  labelKey: string;
};

export const DEFAULT_MODE: CalculatorMode = 'factorize';
export const DEFAULT_FACTORIZE_INPUT = '360';
export const DEFAULT_GCD_LCM_INPUT = '12, 18, 24';

export const MIN_FACTORIZE = 2n;
export const MAX_FACTORIZE = 1_000_000_000_000n; // 10^12
export const MIN_GCD_LCM_COUNT = 2;
export const MAX_GCD_LCM_COUNT = 20;
export const MIN_GCD_LCM_VALUE = 1n;
export const MAX_GCD_LCM_VALUE = 1_000_000_000_000_000_000_000_000_000_000n; // 10^30
export const MAX_DISPLAY_DIVISORS = 200;
export const MAX_ERROR_DETAIL_LENGTH = 40;
const MAX_ENUMERATE_DIVISORS = 10_000n;

export const PRESETS: readonly PresetItem[] = [
  { id: 'p360', mode: 'factorize', input: '360', labelKey: 'preset360' },
  { id: 'p28', mode: 'factorize', input: '28', labelKey: 'preset28' },
  { id: 'p97', mode: 'factorize', input: '97', labelKey: 'preset97' },
  { id: 'p2026', mode: 'factorize', input: '2026', labelKey: 'preset2026' },
  { id: 'pGcdLcm', mode: 'gcd-lcm', input: '12, 18, 24', labelKey: 'presetGcdLcm' },
];

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '-': '⁻',
};

export function toSuperscript(value: number | bigint): string {
  return value
    .toString()
    .split('')
    .map((ch) => SUPERSCRIPT_DIGITS[ch] ?? ch)
    .join('');
}

export function formatBigInt(lang: LocaleId, value: bigint): string {
  try {
    return new Intl.NumberFormat(getLocale(lang).code).format(value);
  } catch {
    return new Intl.NumberFormat('en').format(value);
  }
}

export function bigIntAbs(value: bigint): bigint {
  return value < 0n ? -value : value;
}

export function bigIntGcd(a: bigint, b: bigint): bigint {
  let x = bigIntAbs(a);
  let y = bigIntAbs(b);
  while (y !== 0n) {
    const r = x % y;
    x = y;
    y = r;
  }
  return x;
}

export function bigIntLcm(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  const x = bigIntAbs(a);
  const y = bigIntAbs(b);
  return (x / bigIntGcd(x, y)) * y;
}

export function bigIntPow(base: bigint, exponent: number): bigint {
  let result = 1n;
  let b = base;
  let e = exponent;
  while (e > 0) {
    if ((e & 1) === 1) result *= b;
    e >>= 1;
    if (e > 0) b *= b;
  }
  return result;
}

export function formatFactorizationExponential(factors: readonly PrimeFactor[]): string {
  if (factors.length === 0) return '1';
  return factors
    .map((f) =>
      f.exponent === 1 ? f.prime.toString() : `${f.prime.toString()}${toSuperscript(f.exponent)}`,
    )
    .join(' × ');
}

export function formatFactorizationCaret(factors: readonly PrimeFactor[]): string {
  if (factors.length === 0) return '1';
  return factors
    .map((f) => (f.exponent === 1 ? f.prime.toString() : `${f.prime.toString()}^${f.exponent}`))
    .join(' × ');
}

export function formatFactorizationExpanded(factors: readonly PrimeFactor[]): string {
  if (factors.length === 0) return '1';
  const parts: string[] = [];
  for (const factor of factors) {
    const label = factor.prime.toString();
    for (let i = 0; i < factor.exponent; i++) {
      parts.push(label);
    }
  }
  return parts.join(' × ');
}

// Japanese and Chinese input methods type full-width digits and commas.
function toAsciiDigits(text: string): string {
  return text.replace(/[\uFF10-\uFF19\uFF0C]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

export function parseFactorizeInput(raw: string): Result<bigint, FactorizeErrorCode> {
  const trimmed = toAsciiDigits(raw).trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }

  let normalized: string;
  if (/^\d+$/.test(trimmed)) {
    normalized = trimmed;
  } else if (/^[1-9]\d{0,2}([,. \u00A0\u202F])\d{3}(\1\d{3})*$/.test(trimmed)) {
    // Grouped as any locale prints it, with one separator throughout.
    normalized = trimmed.replace(/\D/g, '');
  } else {
    return { ok: false, error: 'invalid_integer' };
  }

  if (exceedsDigits(normalized, MAX_FACTORIZE)) {
    return { ok: false, error: 'too_large' };
  }

  const value = BigInt(normalized);
  if (value < MIN_FACTORIZE) {
    return { ok: false, error: 'too_small' };
  }
  if (value > MAX_FACTORIZE) {
    return { ok: false, error: 'too_large' };
  }
  return { ok: true, value };
}

// A pasted token can be huge: keep the echoed part short enough to read.
function shortenDetail(token: string): string {
  return token.length > MAX_ERROR_DETAIL_LENGTH
    ? `${token.slice(0, MAX_ERROR_DETAIL_LENGTH).replace(/[\uD800-\uDBFF]$/, '')}…`
    : token;
}

// Digit count without leading zeros, checked before the costly BigInt conversion.
function exceedsDigits(digits: string, max: bigint): boolean {
  return digits.replace(/^0+/, '').length > max.toString().length;
}

export function parseGcdLcmInput(raw: string): Result<bigint[], GcdLcmErrorCode> {
  const trimmed = toAsciiDigits(raw).trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }

  const tokens = trimmed.split(/[\s,;\u3001\uFF0C\uFF1B]+/).filter(Boolean);
  if (tokens.length === 0) {
    return { ok: false, error: 'empty' };
  }
  if (tokens.length > MAX_GCD_LCM_COUNT) {
    return { ok: false, error: 'too_many_numbers' };
  }

  const values: bigint[] = [];
  for (const token of tokens) {
    if (!/^\d+$/.test(token)) {
      return { ok: false, error: 'invalid_token', detail: shortenDetail(token) };
    }
    if (exceedsDigits(token, MAX_GCD_LCM_VALUE)) {
      return { ok: false, error: 'value_too_large', detail: shortenDetail(token) };
    }
    const val = BigInt(token);
    if (val === 0n) {
      return { ok: false, error: 'zero_not_allowed', detail: shortenDetail(token) };
    }
    if (val > MAX_GCD_LCM_VALUE) {
      return { ok: false, error: 'value_too_large', detail: shortenDetail(token) };
    }
    values.push(val);
  }

  if (values.length < MIN_GCD_LCM_COUNT) {
    return { ok: false, error: 'too_few_numbers' };
  }

  return { ok: true, value: values };
}

function factorizeSafeNumber(n: number): { factors: PrimeFactor[]; divisionSteps: DivisionStep[] } {
  const factors: PrimeFactor[] = [];
  const divisionSteps: DivisionStep[] = [];
  let rem = n;

  const divideOut = (divisor: number) => {
    let exponent = 0;
    while (rem % divisor === 0) {
      const next = rem / divisor;
      divisionSteps.push({
        dividend: BigInt(rem),
        divisor: BigInt(divisor),
        quotient: BigInt(next),
      });
      rem = next;
      exponent++;
    }
    if (exponent > 0) {
      factors.push({ prime: BigInt(divisor), exponent });
    }
  };

  divideOut(2);
  divideOut(3);

  // 6k ± 1 wheel trial division; exact in IEEE-754 double since rem <= 10^12 < 2^53.
  for (let d = 5; d * d <= rem; d += 6) {
    if (rem % d === 0) divideOut(d);
    const d2 = d + 2;
    if (rem % d2 === 0) divideOut(d2);
  }

  if (rem > 1) {
    divisionSteps.push({
      dividend: BigInt(rem),
      divisor: BigInt(rem),
      quotient: 1n,
    });
    factors.push({ prime: BigInt(rem), exponent: 1 });
  }

  return { factors, divisionSteps };
}

function generateSortedDivisors(factors: readonly PrimeFactor[]): bigint[] {
  let list: bigint[] = [1n];
  for (const factor of factors) {
    const prevLength = list.length;
    let power = 1n;
    for (let e = 1; e <= factor.exponent; e++) {
      power *= factor.prime;
      for (let i = 0; i < prevLength; i++) {
        list.push(list[i] * power);
      }
    }
  }
  list.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return list;
}

export function factorizeInteger(n: bigint): Result<FactorizationResult, FactorizeErrorCode> {
  if (n < MIN_FACTORIZE) {
    return { ok: false, error: 'too_small' };
  }
  if (n > MAX_FACTORIZE) {
    return { ok: false, error: 'too_large' };
  }

  const { factors, divisionSteps } = factorizeSafeNumber(Number(n));
  const isPrime = factors.length === 1 && factors[0].exponent === 1;

  let divisorCount = 1n;
  let sumOfDivisors = 1n;
  let eulerTotient = 1n;

  for (const { prime, exponent } of factors) {
    divisorCount *= BigInt(exponent + 1);
    sumOfDivisors *= (bigIntPow(prime, exponent + 1) - 1n) / (prime - 1n);
    eulerTotient *= bigIntPow(prime, exponent - 1) * (prime - 1n);
  }

  const properDivisorSum = sumOfDivisors - n;
  const aliquotType: AliquotType =
    properDivisorSum === n
      ? 'perfect'
      : properDivisorSum > n
        ? 'abundant'
        : 'deficient';

  let divisors: bigint[] = [];
  let divisorsTruncated = false;
  if (divisorCount <= MAX_ENUMERATE_DIVISORS) {
    const allDivisors = generateSortedDivisors(factors);
    if (allDivisors.length > MAX_DISPLAY_DIVISORS) {
      divisors = allDivisors.slice(0, MAX_DISPLAY_DIVISORS);
      divisorsTruncated = true;
    } else {
      divisors = allDivisors;
    }
  } else {
    divisorsTruncated = true;
  }

  return {
    ok: true,
    value: {
      n,
      isPrime,
      factors,
      exponential: formatFactorizationExponential(factors),
      caret: formatFactorizationCaret(factors),
      expanded: formatFactorizationExpanded(factors),
      divisionSteps,
      divisorCount,
      divisors,
      divisorsTruncated,
      sumOfDivisors,
      properDivisorSum,
      eulerTotient,
      aliquotType,
    },
  };
}

export function computeEuclideanSteps(left: bigint, right: bigint): EuclideanStep[] {
  let a = bigIntAbs(left);
  let b = bigIntAbs(right);
  if (a < b) {
    const tmp = a;
    a = b;
    b = tmp;
  }

  const steps: EuclideanStep[] = [];
  while (b !== 0n) {
    const quotient = a / b;
    const remainder = a % b;
    steps.push({ a, b, quotient, remainder });
    a = b;
    b = remainder;
  }
  return steps;
}

export function calculateGcdLcm(values: readonly bigint[]): Result<GcdLcmResult, GcdLcmErrorCode> {
  if (values.length < MIN_GCD_LCM_COUNT) {
    return { ok: false, error: 'too_few_numbers' };
  }
  if (values.length > MAX_GCD_LCM_COUNT) {
    return { ok: false, error: 'too_many_numbers' };
  }
  for (const val of values) {
    if (val <= 0n) {
      return { ok: false, error: 'zero_not_allowed', detail: val.toString() };
    }
    if (val > MAX_GCD_LCM_VALUE) {
      return { ok: false, error: 'value_too_large', detail: val.toString() };
    }
  }

  let runningGcd = values[0];
  let runningLcm = values[0];
  const euclideanStages: EuclideanStage[] = [];

  for (let i = 1; i < values.length; i++) {
    const next = values[i];
    const stageSteps = computeEuclideanSteps(runningGcd, next);
    const stageGcd = bigIntGcd(runningGcd, next);
    const stageLcm = bigIntLcm(runningLcm, next);
    euclideanStages.push({
      left: runningGcd,
      right: next,
      gcd: stageGcd,
      lcm: stageLcm,
      steps: stageSteps,
    });
    runningGcd = stageGcd;
    runningLcm = stageLcm;
  }

  const items: GcdLcmItem[] = values.map((val) => {
    if (val === 1n) {
      return {
        value: val,
        isOne: true,
        tooLargeToFactor: false,
        isPrime: false,
        factors: [],
        exponential: '1',
        caret: '1',
      };
    }
    if (val > MAX_FACTORIZE) {
      return {
        value: val,
        isOne: false,
        tooLargeToFactor: true,
        isPrime: null,
        factors: null,
        exponential: null,
        caret: null,
      };
    }
    const { factors } = factorizeSafeNumber(Number(val));
    const isPrime = factors.length === 1 && factors[0].exponent === 1;
    return {
      value: val,
      isOne: false,
      tooLargeToFactor: false,
      isPrime,
      factors,
      exponential: formatFactorizationExponential(factors),
      caret: formatFactorizationCaret(factors),
    };
  });

  // Build prime-power GCD / LCM summary expressions if all values were factorized
  let factorGcdExpression: string | null = null;
  let factorLcmExpression: string | null = null;
  if (items.every((item) => item.factors !== null)) {
    const primeExponents = new Map<bigint, number[]>();
    items.forEach((item, idx) => {
      for (const f of item.factors!) {
        let arr = primeExponents.get(f.prime);
        if (!arr) {
          arr = new Array(items.length).fill(0);
          primeExponents.set(f.prime, arr);
        }
        arr[idx] = f.exponent;
      }
    });

    const sortedPrimes = Array.from(primeExponents.keys()).sort((a, b) =>
      a < b ? -1 : a > b ? 1 : 0,
    );
    const gcdFactors: PrimeFactor[] = [];
    const lcmFactors: PrimeFactor[] = [];

    for (const p of sortedPrimes) {
      const exps = primeExponents.get(p)!;
      const minExp = Math.min(...exps);
      const maxExp = Math.max(...exps);
      if (minExp > 0) gcdFactors.push({ prime: p, exponent: minExp });
      if (maxExp > 0) lcmFactors.push({ prime: p, exponent: maxExp });
    }

    factorGcdExpression = formatFactorizationExponential(gcdFactors);
    factorLcmExpression = formatFactorizationExponential(lcmFactors);
  }

  return {
    ok: true,
    value: {
      values: [...values],
      gcd: runningGcd,
      lcm: runningLcm,
      isCoprime: runningGcd === 1n,
      items,
      euclideanStages,
      factorGcdExpression,
      factorLcmExpression,
    },
  };
}
