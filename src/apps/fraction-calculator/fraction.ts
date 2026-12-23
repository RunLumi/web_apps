export type Fraction = { num: bigint; den: bigint };

export type MixedNumber = { sign: 1 | -1; whole: bigint; num: bigint; den: bigint };

export type FractionOp = 'add' | 'sub' | 'mul' | 'div';

export type SimplifyResult = {
  reduced: Fraction;
  gcd: bigint;
  mixed: MixedNumber;
  decimal: number;
  percent: number;
  isInteger: boolean;
};

export const MAX_ABS = 1_000_000_000_000n;

function absBigInt(value: bigint): bigint {
  return value < 0n ? -value : value;
}

/**
 * Greatest common divisor of two BigInt integers (non-negative).
 */
export function gcd(a: bigint, b: bigint): bigint {
  let x = absBigInt(a);
  let y = absBigInt(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

/**
 * Simplifies a numerator/denominator pair and computes mixed-number, decimal, and percentage forms.
 * Returns null when denominator is 0 or any absolute value exceeds 1,000,000,000,000.
 */
export function simplify(num: bigint, den: bigint): SimplifyResult | null {
  if (den === 0n) return null;
  const absNum = absBigInt(num);
  const absDen = absBigInt(den);
  if (absNum > MAX_ABS || absDen > MAX_ABS) return null;

  const signedNum = den < 0n ? -num : num;
  const divisor = gcd(signedNum, absDen);
  const rNum = signedNum / divisor;
  const rDen = absDen / divisor;

  const reduced: Fraction = { num: rNum, den: rDen };
  const sign: 1 | -1 = rNum < 0n ? -1 : 1;
  const rAbsNum = absBigInt(rNum);
  const mixed: MixedNumber = {
    sign,
    whole: rAbsNum / rDen,
    num: rAbsNum % rDen,
    den: rDen,
  };

  const decimal = rNum === 0n ? 0 : Number(rNum) / Number(rDen);
  const percent = rNum === 0n ? 0 : (Number(rNum) * 100) / Number(rDen);

  return {
    reduced,
    gcd: divisor,
    mixed,
    decimal,
    percent,
    isInteger: rDen === 1n,
  };
}

/**
 * Converts a mixed number (optional whole part + fraction) into a reduced Fraction.
 * Handles negative whole parts cleanly (e.g. -2 and 1/3 -> -7/3).
 */
export function fromMixed(whole: bigint, num: bigint, den: bigint): Fraction | null {
  if (den === 0n) return null;
  if (absBigInt(whole) > MAX_ABS || absBigInt(num) > MAX_ABS || absBigInt(den) > MAX_ABS) {
    return null;
  }

  const d = absBigInt(den);
  const n = den < 0n ? -num : num;

  let totalNum: bigint;
  if (whole === 0n) {
    totalNum = n;
  } else if (whole > 0n) {
    totalNum = whole * d + n;
  } else {
    totalNum = whole * d - absBigInt(n);
  }

  const res = simplify(totalNum, d);
  return res ? res.reduced : null;
}

/**
 * Performs exact arithmetic (+, -, *, /) on two fractions.
 * Returns null on division by zero, zero denominator, or overflow past MAX_ABS.
 */
export function operate(
  a: Fraction,
  b: Fraction,
  op: FractionOp,
): { result: SimplifyResult; lcd: bigint } | null {
  const sa = simplify(a.num, a.den);
  const sb = simplify(b.num, b.den);
  if (!sa || !sb) return null;

  const fa = sa.reduced;
  const fb = sb.reduced;
  const gDen = gcd(fa.den, fb.den);
  const lcd = (fa.den / gDen) * fb.den;

  let resNum: bigint;
  let resDen: bigint;

  if (op === 'add' || op === 'sub') {
    if (lcd > MAX_ABS) return null;
    const scaleA = lcd / fa.den;
    const scaleB = lcd / fb.den;
    resNum = op === 'add' ? fa.num * scaleA + fb.num * scaleB : fa.num * scaleA - fb.num * scaleB;
    resDen = lcd;
  } else if (op === 'mul') {
    const g1 = gcd(fa.num, fb.den);
    const g2 = gcd(fb.num, fa.den);
    resNum = (fa.num / g1) * (fb.num / g2);
    resDen = (fa.den / g2) * (fb.den / g1);
  } else {
    if (fb.num === 0n) return null;
    const invNum = fb.num < 0n ? -fb.den : fb.den;
    const invDen = absBigInt(fb.num);
    const g1 = gcd(fa.num, invDen);
    const g2 = gcd(invNum, fa.den);
    resNum = (fa.num / g1) * (invNum / g2);
    resDen = (fa.den / g2) * (invDen / g1);
  }

  const result = simplify(resNum, resDen);
  if (!result) return null;

  return { result, lcd };
}

/**
 * Formats a fraction as "num/den" or an integer string when denominator is 1.
 */
export function formatFraction(f: Fraction): string {
  if (f.den === 0n) return '0';
  const num = f.den < 0n ? -f.num : f.num;
  const den = absBigInt(f.den);
  if (num === 0n) return '0';
  if (den === 1n) return num.toString();
  return `${num}/${den}`;
}

/**
 * Formats a mixed number (e.g. "1 3/4", "-2 1/3", "-1/3", "3", "0").
 */
export function formatMixed(m: MixedNumber): string {
  if (m.whole === 0n && m.num === 0n) return '0';
  const prefix = m.sign < 0 ? '-' : '';
  if (m.num === 0n) return `${prefix}${m.whole}`;
  if (m.whole === 0n) return `${prefix}${m.num}/${m.den}`;
  return `${prefix}${m.whole} ${m.num}/${m.den}`;
}

/**
 * Parses an integer string into a bounded BigInt, or returns null when invalid.
 * Copied text often uses the typographic minus sign (U+2212), so it is read as a hyphen-minus.
 */
export function parseBigIntInput(raw: string, allowEmptyZero = false): bigint | null {
  const trimmed = raw.trim().replace(/\u2212/g, '-');
  if (trimmed === '') return allowEmptyZero ? 0n : null;
  if (!/^[+-]?\d+$/.test(trimmed)) return null;
  const value = BigInt(trimmed);
  if (absBigInt(value) > MAX_ABS) return null;
  return value;
}

/**
 * Formats num/den with up to 6 decimal places (half away from zero), using integer
 * arithmetic so large quotients do not pick up floating-point digits.
 */
export function formatRatio6(num: bigint, den: bigint, separator = '.'): string {
  if (den === 0n) return '0';
  const d = absBigInt(den);
  const scaled = (absBigInt(num) * 2_000_000n + d) / (2n * d);
  if (scaled === 0n) return '0';
  const sign = num < 0n !== den < 0n ? '-' : '';
  const digits = (scaled % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return `${sign}${scaled / 1_000_000n}${digits ? separator + digits : ''}`;
}

/**
 * True for input such as "2 -1/3": a positive whole part with a negative fraction,
 * which cannot be written as a mixed number.
 */
export function hasMisplacedSign(whole: bigint, num: bigint, den: bigint): boolean {
  return whole > 0n && num !== 0n && num < 0n !== den < 0n;
}
