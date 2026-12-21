export type TermKey = 'A' | 'B' | 'C' | 'D';
export type TargetMode = 'auto' | TermKey;
export type RoundingOption = 'auto' | '0' | '1' | '2' | '3' | '4' | '6';
export type AppMode = 'solve' | 'simplify' | 'divide' | 'ladder';
export type PresetId =
  | 'screen-16-9'
  | 'concrete-1-2-3'
  | 'map-1-50000'
  | 'recipe-5-3'
  | 'profit-50-30-20';

export type Rational = {
  num: bigint;
  den: bigint;
};

export type InputErrorCode =
  | 'empty'
  | 'invalid_number'
  | 'out_of_bounds'
  | 'too_many_decimals'
  | 'need_three_values'
  | 'division_by_zero'
  | 'need_two_terms'
  | 'too_many_terms'
  | 'all_zero'
  | 'negative_not_allowed'
  | 'invalid_total'
  | 'invalid_factor';

export type ParseResult =
  | { ok: true; value: Rational; numeric: number; decimalPlaces: number }
  | { ok: false; error: InputErrorCode };

export const BOUNDS = {
  maxAbsValue: 1e12,
  maxDecimalPlaces: 10,
  maxTerms: 12,
  minTerms: 2,
  maxFactor: 1e6,
} as const;

export const TERM_KEYS: readonly TermKey[] = ['A', 'B', 'C', 'D'];
export const DEFAULT_LADDER_FACTORS: readonly number[] = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12];
export const PRESET_ORDER: readonly PresetId[] = [
  'screen-16-9',
  'concrete-1-2-3',
  'map-1-50000',
  'recipe-5-3',
  'profit-50-30-20',
];

export type PresetConfig = {
  id: PresetId;
  proportion: { a: string; b: string; c: string; d: string; target: TargetMode };
  simplify: { terms: string[]; compareA: string; compareB: string; compareC: string; compareD: string };
  divide: { total: string; decimals: number; partLabels: string[]; partValues: string[] };
  ladder: { terms: string[]; customFactor: string };
};

export const PRESETS: Record<PresetId, PresetConfig> = {
  'screen-16-9': {
    id: 'screen-16-9',
    proportion: { a: '16', b: '9', c: '1920', d: '', target: 'auto' },
    simplify: { terms: ['1920', '1080'], compareA: '16', compareB: '9', compareC: '1920', compareD: '1080' },
    divide: { total: '1920', decimals: 0, partLabels: ['W', 'H'], partValues: ['16', '9'] },
    ladder: { terms: ['16', '9'], customFactor: '120' },
  },
  'concrete-1-2-3': {
    id: 'concrete-1-2-3',
    proportion: { a: '1', b: '3', c: '4', d: '', target: 'auto' },
    simplify: { terms: ['1', '2', '3'], compareA: '1', compareB: '2', compareC: '2', compareD: '3' },
    divide: { total: '600', decimals: 1, partLabels: ['1', '2', '3'], partValues: ['1', '2', '3'] },
    ladder: { terms: ['1', '2', '3'], customFactor: '25' },
  },
  'map-1-50000': {
    id: 'map-1-50000',
    proportion: { a: '1', b: '50000', c: '3.5', d: '', target: 'auto' },
    simplify: { terms: ['1', '50000'], compareA: '1', compareB: '50000', compareC: '2', compareD: '100000' },
    divide: { total: '1000', decimals: 2, partLabels: ['A', 'B'], partValues: ['1', '50000'] },
    ladder: { terms: ['1', '50000'], customFactor: '3.5' },
  },
  'recipe-5-3': {
    id: 'recipe-5-3',
    proportion: { a: '5', b: '3', c: '750', d: '', target: 'auto' },
    simplify: { terms: ['500', '300'], compareA: '5', compareB: '3', compareC: '7', compareD: '4' },
    divide: { total: '800', decimals: 0, partLabels: ['5', '3'], partValues: ['5', '3'] },
    ladder: { terms: ['5', '3'], customFactor: '1.5' },
  },
  'profit-50-30-20': {
    id: 'profit-50-30-20',
    proportion: { a: '50', b: '30', c: '1000', d: '', target: 'auto' },
    simplify: { terms: ['50', '30', '20'], compareA: '50', compareB: '30', compareC: '5', compareD: '3' },
    divide: { total: '12000', decimals: 2, partLabels: ['50', '30', '20'], partValues: ['50', '30', '20'] },
    ladder: { terms: ['5', '3', '2'], customFactor: '2.5' },
  },
};

export function absBigInt(n: bigint): bigint {
  return n < 0n ? -n : n;
}

export function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = absBigInt(a);
  let y = absBigInt(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function lcmBigInt(a: bigint, b: bigint): bigint {
  const x = absBigInt(a);
  const y = absBigInt(b);
  if (x === 0n || y === 0n) return 0n;
  return (x / gcdBigInt(x, y)) * y;
}

export function pow10BigInt(exp: number): bigint {
  if (exp <= 0) return 1n;
  return 10n ** BigInt(exp);
}

export function ratSimplify(num: bigint, den: bigint): Rational {
  if (den === 0n) {
    throw new Error('Division by zero in rational simplification');
  }
  if (num === 0n) return { num: 0n, den: 1n };
  const sign = den < 0n ? -1n : 1n;
  const n = num * sign;
  const d = den * sign;
  const g = gcdBigInt(n, d);
  return { num: n / g, den: d / g };
}

export function ratFromInt(n: number | bigint): Rational {
  return { num: typeof n === 'bigint' ? n : BigInt(Math.trunc(n)), den: 1n };
}

export function ratAdd(a: Rational, b: Rational): Rational {
  return ratSimplify(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function ratSub(a: Rational, b: Rational): Rational {
  return ratSimplify(a.num * b.den - b.num * a.den, a.den * b.den);
}

export function ratMul(a: Rational, b: Rational): Rational {
  return ratSimplify(a.num * b.num, a.den * b.den);
}

export function ratDiv(a: Rational, b: Rational): Rational {
  if (b.num === 0n) {
    throw new Error('Division by zero in rational division');
  }
  return ratSimplify(a.num * b.den, a.den * b.num);
}

export function ratCmp(a: Rational, b: Rational): -1 | 0 | 1 {
  const lhs = a.num * b.den;
  const rhs = b.num * a.den;
  if (lhs < rhs) return -1;
  if (lhs > rhs) return 1;
  return 0;
}

export function ratAbs(a: Rational): Rational {
  return { num: absBigInt(a.num), den: a.den };
}

export function ratToNumber(r: Rational): number {
  if (r.num === 0n) return 0;
  // Scale safely to avoid Infinity for large numerator/denominator with moderate quotient.
  const absNum = absBigInt(r.num);
  const absDen = r.den;
  const intPart = absNum / absDen;
  const rem = absNum % absDen;
  if (intPart > 9007199254740991n) {
    const sign = r.num < 0n ? -1 : 1;
    return sign * (Number(r.num) / Number(r.den));
  }
  const scale = 1_000_000_000_000n;
  const fracScaled = (rem * scale + absDen / 2n) / absDen;
  const sign = r.num < 0n ? -1 : 1;
  return sign * (Number(intPart) + Number(fracScaled) / 1e12);
}

export function ratToFractionString(r: Rational): string {
  const s = ratSimplify(r.num, r.den);
  if (s.den === 1n) return s.num.toString();
  return `${s.num.toString()}/${s.den.toString()}`;
}

export function roundToDigits(value: number, digits: number): number {
  if (!Number.isFinite(value)) return value;
  const f = 10 ** digits;
  const res = Math.round((value + Number.EPSILON * Math.sign(value)) * f) / f;
  return Object.is(res, -0) ? 0 : res;
}

export function formatPlainDecimal(value: number, rounding: RoundingOption = 'auto'): string {
  if (!Number.isFinite(value)) return '—';
  const normalized = Math.abs(value) < 1e-12 ? 0 : value;
  if (rounding === 'auto') {
    const abs = Math.abs(normalized);
    const digits = abs >= 1000 ? 2 : abs >= 10 ? 4 : 6;
    const rounded = roundToDigits(normalized, digits);
    const s = rounded.toFixed(digits).replace(/\.?0+$/, '');
    return s === '-0' ? '0' : s;
  }
  const d = Number(rounding);
  const rounded = roundToDigits(normalized, d);
  const s = rounded.toFixed(d);
  return s === '-0' ? '0' : s;
}

/**
 * Parses a decimal or simple fraction string (e.g. "3.5", "-0.25", "1e-2", "3/4") into an exact Rational.
 */
export function parseRational(raw: string): ParseResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'empty' };

  // Support simple fraction notation like "3/4" or "-5/2"
  const fracMatch = /^([+-]?\d+(?:\.\d+)?)\s*\/\s*([+-]?\d+(?:\.\d+)?)$/.exec(trimmed);
  if (fracMatch) {
    const top = parseRational(fracMatch[1]);
    const bot = parseRational(fracMatch[2]);
    if (!top.ok) return top;
    if (!bot.ok) return bot;
    if (bot.value.num === 0n) return { ok: false, error: 'division_by_zero' };
    const value = ratDiv(top.value, bot.value);
    const numeric = ratToNumber(value);
    if (!Number.isFinite(numeric) || Math.abs(numeric) > BOUNDS.maxAbsValue) {
      return { ok: false, error: 'out_of_bounds' };
    }
    return { ok: true, value, numeric, decimalPlaces: Math.max(top.decimalPlaces, bot.decimalPlaces) };
  }

  const decMatch = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(trimmed);
  if (!decMatch) return { ok: false, error: 'invalid_number' };

  const sign = decMatch[1] === '-' ? -1n : 1n;
  const intStr = decMatch[2] ?? '0';
  const fracStr = decMatch[3] ?? decMatch[4] ?? '';
  const exp = decMatch[5] ? Number(decMatch[5]) : 0;

  if (!Number.isInteger(exp) || Math.abs(exp) > 12) {
    return { ok: false, error: 'out_of_bounds' };
  }

  const effectiveDecimals = Math.max(0, fracStr.length - exp);
  if (effectiveDecimals > BOUNDS.maxDecimalPlaces) {
    return { ok: false, error: 'too_many_decimals' };
  }

  const digits = (intStr + fracStr).replace(/^0+(?=\d)/, '') || '0';
  let num = BigInt(digits) * sign;
  let den = 1n;

  const shift = exp - fracStr.length;
  if (shift >= 0) {
    num *= pow10BigInt(shift);
  } else {
    den = pow10BigInt(-shift);
  }

  const value = ratSimplify(num, den);
  const numeric = ratToNumber(value);
  if (!Number.isFinite(numeric) || Math.abs(numeric) > BOUNDS.maxAbsValue) {
    return { ok: false, error: 'out_of_bounds' };
  }

  const trimmedFracLen = fracStr.replace(/0+$/, '').length;
  const decimalPlaces = Math.max(0, trimmedFracLen - exp);
  return { ok: true, value, numeric, decimalPlaces };
}

export type TermDisplay = {
  key: TermKey;
  rat: Rational;
  num: number;
  fraction: string;
  isExactInt: boolean;
};

export type SolveStepKind =
  | 'setup'
  | 'cross_multiply'
  | 'product'
  | 'isolate'
  | 'verify'
  | 'compare_products';

export type AlgebraStep = {
  kind: SolveStepKind;
  equation: string;
};

export type ProportionSolvedResult = {
  kind: 'solved';
  unknown: TermKey;
  terms: Record<TermKey, TermDisplay>;
  solvedRat: Rational;
  solvedNum: number;
  solvedFraction: string;
  isExactInt: boolean;
  crossProductRat: Rational;
  crossProductNum: number;
  scaleFactorRat: Rational | null;
  scaleFactorNum: number | null;
  unitRatioAB: number | null;
  unitRatioCD: number | null;
  steps: AlgebraStep[];
};

export type ProportionVerifiedResult = {
  kind: 'verified';
  isEqual: boolean;
  terms: Record<TermKey, TermDisplay>;
  adRat: Rational;
  adNum: number;
  bcRat: Rational;
  bcNum: number;
  deltaRat: Rational;
  deltaNum: number;
  ratioAB: Rational | null;
  ratioABNum: number | null;
  ratioCD: Rational | null;
  ratioCDNum: number | null;
  ratioDiffPct: number | null;
  scaleFactorRat: Rational | null;
  scaleFactorNum: number | null;
  steps: AlgebraStep[];
};

export type ProportionResult =
  | { ok: true; data: ProportionSolvedResult | ProportionVerifiedResult }
  | { ok: false; error: InputErrorCode; field?: TermKey };

function makeTermDisplay(key: TermKey, rat: Rational): TermDisplay {
  const s = ratSimplify(rat.num, rat.den);
  return {
    key,
    rat: s,
    num: ratToNumber(s),
    fraction: ratToFractionString(s),
    isExactInt: s.den === 1n,
  };
}

function fmtStepRat(r: Rational, rounding: RoundingOption): string {
  const s = ratSimplify(r.num, r.den);
  if (s.den === 1n) return s.num.toString();
  return formatPlainDecimal(ratToNumber(s), rounding === 'auto' ? 'auto' : rounding);
}

/**
 * Solves A : B = C : D for the unknown term, or verifies equality when all four terms are provided.
 */
export function solveProportion(
  inputs: Record<TermKey, string>,
  target: TargetMode = 'auto',
  rounding: RoundingOption = 'auto',
): ProportionResult {
  const parsed: Partial<Record<TermKey, Rational>> = {};
  const blankKeys: TermKey[] = [];

  for (const key of TERM_KEYS) {
    if (target !== 'auto' && key === target) {
      blankKeys.push(key);
      continue;
    }
    const raw = inputs[key].trim();
    if (!raw) {
      blankKeys.push(key);
      continue;
    }
    const p = parseRational(raw);
    if (!p.ok) {
      return { ok: false, error: p.error, field: key };
    }
    parsed[key] = p.value;
  }

  // Verify Mode when all 4 are filled in auto mode
  if (target === 'auto' && blankKeys.length === 0) {
    const a = parsed.A!;
    const b = parsed.B!;
    const c = parsed.C!;
    const d = parsed.D!;
    const adRat = ratMul(a, d);
    const bcRat = ratMul(b, c);
    const deltaRat = ratSub(adRat, bcRat);
    const isEqual = deltaRat.num === 0n;
    const ratioAB = b.num !== 0n ? ratDiv(a, b) : null;
    const ratioCD = d.num !== 0n ? ratDiv(c, d) : null;
    const ratioABNum = ratioAB ? ratToNumber(ratioAB) : null;
    const ratioCDNum = ratioCD ? ratToNumber(ratioCD) : null;

    let ratioDiffPct: number | null = null;
    if (ratioABNum !== null && ratioCDNum !== null) {
      const denom = Math.max(Math.abs(ratioABNum), Math.abs(ratioCDNum));
      if (denom > 0) {
        ratioDiffPct = Math.abs(ratioABNum - ratioCDNum) / denom;
      } else {
        ratioDiffPct = 0;
      }
    }

    const scaleFactorRat = a.num !== 0n ? ratDiv(c, a) : b.num !== 0n ? ratDiv(d, b) : null;

    const fa = fmtStepRat(a, rounding);
    const fb = fmtStepRat(b, rounding);
    const fc = fmtStepRat(c, rounding);
    const fd = fmtStepRat(d, rounding);
    const fad = fmtStepRat(adRat, rounding);
    const fbc = fmtStepRat(bcRat, rounding);
    const cmpSym = isEqual ? '=' : '≠';

    const steps: AlgebraStep[] = [
      { kind: 'setup', equation: `${fa} / ${fb} ?= ${fc} / ${fd}` },
      { kind: 'cross_multiply', equation: `(${fa} × ${fd}) vs (${fb} × ${fc})` },
      { kind: 'compare_products', equation: `${fad} ${cmpSym} ${fbc}` },
    ];

    return {
      ok: true,
      data: {
        kind: 'verified',
        isEqual,
        terms: {
          A: makeTermDisplay('A', a),
          B: makeTermDisplay('B', b),
          C: makeTermDisplay('C', c),
          D: makeTermDisplay('D', d),
        },
        adRat,
        adNum: ratToNumber(adRat),
        bcRat,
        bcNum: ratToNumber(bcRat),
        deltaRat,
        deltaNum: ratToNumber(deltaRat),
        ratioAB,
        ratioABNum,
        ratioCD,
        ratioCDNum,
        ratioDiffPct,
        scaleFactorRat,
        scaleFactorNum: scaleFactorRat ? ratToNumber(scaleFactorRat) : null,
        steps,
      },
    };
  }

  if (blankKeys.length !== 1) {
    return { ok: false, error: 'need_three_values' };
  }

  const unknown = blankKeys[0];
  let a = parsed.A;
  let b = parsed.B;
  let c = parsed.C;
  let d = parsed.D;
  let diag1: Rational;
  let diag2: Rational;
  let coeff: Rational;

  if (unknown === 'A') {
    diag1 = b!;
    diag2 = c!;
    coeff = d!;
  } else if (unknown === 'B') {
    diag1 = a!;
    diag2 = d!;
    coeff = c!;
  } else if (unknown === 'C') {
    diag1 = a!;
    diag2 = d!;
    coeff = b!;
  } else {
    diag1 = b!;
    diag2 = c!;
    coeff = a!;
  }

  if (coeff.num === 0n) {
    const divField: TermKey =
      unknown === 'A' ? 'D' : unknown === 'B' ? 'C' : unknown === 'C' ? 'B' : 'A';
    return { ok: false, error: 'division_by_zero', field: divField };
  }

  const product = ratMul(diag1, diag2);
  const solvedRat = ratDiv(product, coeff);
  const solvedNum = ratToNumber(solvedRat);
  if (!Number.isFinite(solvedNum) || Math.abs(solvedNum) > BOUNDS.maxAbsValue) {
    return { ok: false, error: 'out_of_bounds', field: unknown };
  }

  if (unknown === 'A') a = solvedRat;
  if (unknown === 'B') b = solvedRat;
  if (unknown === 'C') c = solvedRat;
  if (unknown === 'D') d = solvedRat;

  const finalA = a!;
  const finalB = b!;
  const finalC = c!;
  const finalD = d!;

  const dispA = unknown === 'A' ? 'A' : fmtStepRat(finalA, rounding);
  const dispB = unknown === 'B' ? 'B' : fmtStepRat(finalB, rounding);
  const dispC = unknown === 'C' ? 'C' : fmtStepRat(finalC, rounding);
  const dispD = unknown === 'D' ? 'D' : fmtStepRat(finalD, rounding);
  const fDiag1 = fmtStepRat(diag1, rounding);
  const fDiag2 = fmtStepRat(diag2, rounding);
  const fCoeff = fmtStepRat(coeff, rounding);
  const fProd = fmtStepRat(product, rounding);
  const fSolved = fmtStepRat(solvedRat, rounding);
  const fSolvedExact = ratToFractionString(solvedRat);
  const isolateTail =
    solvedRat.den === 1n ? fSolved : `${fSolvedExact} = ${fSolved}`;

  const steps: AlgebraStep[] = [
    { kind: 'setup', equation: `${dispA} / ${dispB} = ${dispC} / ${dispD}` },
    { kind: 'cross_multiply', equation: `${fCoeff} × ${unknown} = ${fDiag1} × ${fDiag2}` },
    { kind: 'product', equation: `${fCoeff} × ${unknown} = ${fProd}` },
    { kind: 'isolate', equation: `${unknown} = ${fProd} / ${fCoeff} = ${isolateTail}` },
    {
      kind: 'verify',
      equation: `${fmtStepRat(finalA, rounding)} × ${fmtStepRat(finalD, rounding)} = ${fProd} = ${fmtStepRat(finalB, rounding)} × ${fmtStepRat(finalC, rounding)}`,
    },
  ];

  const scaleFactorRat =
    finalA.num !== 0n ? ratDiv(finalC, finalA) : finalB.num !== 0n ? ratDiv(finalD, finalB) : null;
  const unitRatioAB = finalB.num !== 0n ? ratToNumber(ratDiv(finalA, finalB)) : null;
  const unitRatioCD = finalD.num !== 0n ? ratToNumber(ratDiv(finalC, finalD)) : null;

  return {
    ok: true,
    data: {
      kind: 'solved',
      unknown,
      terms: {
        A: makeTermDisplay('A', finalA),
        B: makeTermDisplay('B', finalB),
        C: makeTermDisplay('C', finalC),
        D: makeTermDisplay('D', finalD),
      },
      solvedRat,
      solvedNum,
      solvedFraction: fSolvedExact,
      isExactInt: solvedRat.den === 1n,
      crossProductRat: product,
      crossProductNum: ratToNumber(product),
      scaleFactorRat,
      scaleFactorNum: scaleFactorRat ? ratToNumber(scaleFactorRat) : null,
      unitRatioAB,
      unitRatioCD,
      steps,
    },
  };
}

export type SimplifiedTerm = {
  index: number;
  originalRat: Rational;
  originalNum: number;
  scaledInt: bigint;
  simplifiedInt: bigint;
  simplifiedNum: number;
  fractionOfWhole: number | null;
  unitFirst: number | null;
  unitLast: number | null;
};

export type SimplifiedRatioResult = {
  terms: SimplifiedTerm[];
  simplifiedLabel: string;
  scaleMultiplier: bigint;
  gcdValue: bigint;
  compositionAvailable: boolean;
  totalOriginalNum: number;
  totalSimplifiedInt: bigint;
  unitFirstLabel: string | null;
  unitLastLabel: string | null;
};

export type SimplifyResponse =
  | { ok: true; data: SimplifiedRatioResult }
  | { ok: false; error: InputErrorCode; index?: number };

/**
 * Scales decimal or fractional ratio terms to exact integers via LCM of denominators,
 * then reduces them to lowest integer terms via BigInt GCD.
 */
export function simplifyRatio(rawTerms: readonly string[], rounding: RoundingOption = 'auto'): SimplifyResponse {
  if (rawTerms.length < BOUNDS.minTerms) {
    return { ok: false, error: 'need_two_terms' };
  }
  if (rawTerms.length > BOUNDS.maxTerms) {
    return { ok: false, error: 'too_many_terms' };
  }

  const parsed: Rational[] = [];
  for (let i = 0; i < rawTerms.length; i++) {
    const p = parseRational(rawTerms[i]);
    if (!p.ok) return { ok: false, error: p.error, index: i };
    parsed.push(p.value);
  }

  if (parsed.every((r) => r.num === 0n)) {
    return { ok: false, error: 'all_zero' };
  }

  let lcmDen = 1n;
  for (const r of parsed) {
    lcmDen = lcmBigInt(lcmDen, r.den);
  }

  const scaledInts: bigint[] = parsed.map((r) => r.num * (lcmDen / r.den));
  let gcd = 0n;
  for (const v of scaledInts) {
    if (v === 0n) continue;
    gcd = gcd === 0n ? absBigInt(v) : gcdBigInt(gcd, v);
  }
  if (gcd === 0n) gcd = 1n;

  const simplifiedInts: bigint[] = scaledInts.map((v) => v / gcd);
  const allNonNeg = parsed.every((r) => r.num >= 0n);
  const totalSimplifiedInt = simplifiedInts.reduce((acc, v) => acc + v, 0n);
  const totalOriginalNum = parsed.map((r) => ratToNumber(r)).reduce((acc, v) => acc + v, 0);
  const compositionAvailable = allNonNeg && totalSimplifiedInt > 0n;

  const first = parsed[0];
  const last = parsed[parsed.length - 1];
  const canUnitFirst = first.num !== 0n;
  const canUnitLast = last.num !== 0n;

  const terms: SimplifiedTerm[] = parsed.map((r, index) => {
    const simpInt = simplifiedInts[index];
    const fractionOfWhole =
      compositionAvailable ? ratToNumber({ num: simpInt, den: totalSimplifiedInt }) : null;
    const unitFirst = canUnitFirst ? ratToNumber(ratDiv(r, first)) : null;
    const unitLast = canUnitLast ? ratToNumber(ratDiv(r, last)) : null;
    return {
      index,
      originalRat: r,
      originalNum: ratToNumber(r),
      scaledInt: scaledInts[index],
      simplifiedInt: simpInt,
      simplifiedNum: Number(simpInt),
      fractionOfWhole,
      unitFirst,
      unitLast,
    };
  });

  const simplifiedLabel = simplifiedInts.map((n) => n.toString()).join(' : ');
  const unitFirstLabel = canUnitFirst
    ? terms.map((t) => formatPlainDecimal(t.unitFirst!, rounding === 'auto' ? 'auto' : rounding)).join(' : ')
    : null;
  const unitLastLabel = canUnitLast
    ? terms.map((t) => formatPlainDecimal(t.unitLast!, rounding === 'auto' ? 'auto' : rounding)).join(' : ')
    : null;

  return {
    ok: true,
    data: {
      terms,
      simplifiedLabel,
      scaleMultiplier: lcmDen,
      gcdValue: gcd,
      compositionAvailable,
      totalOriginalNum,
      totalSimplifiedInt,
      unitFirstLabel,
      unitLastLabel,
    },
  };
}

export type RatioCompareResult = {
  operator: '<' | '=' | '>';
  leftRatio: Rational;
  rightRatio: Rational;
  leftNum: number;
  rightNum: number;
  leftSimplified: string;
  rightSimplified: string;
  adNum: number;
  bcNum: number;
  deltaNum: number;
  diffPct: number | null;
};

export type RatioCompareResponse =
  | { ok: true; data: RatioCompareResult }
  | { ok: false; error: InputErrorCode; field?: TermKey };

export function compareRatios(aRaw: string, bRaw: string, cRaw: string, dRaw: string): RatioCompareResponse {
  const entries: Array<[TermKey, string]> = [
    ['A', aRaw],
    ['B', bRaw],
    ['C', cRaw],
    ['D', dRaw],
  ];
  const vals = {} as Record<TermKey, Rational>;
  for (const [k, raw] of entries) {
    const p = parseRational(raw);
    if (!p.ok) return { ok: false, error: p.error, field: k };
    vals[k] = p.value;
  }
  if (vals.B.num === 0n) return { ok: false, error: 'division_by_zero', field: 'B' };
  if (vals.D.num === 0n) return { ok: false, error: 'division_by_zero', field: 'D' };

  const leftRatio = ratDiv(vals.A, vals.B);
  const rightRatio = ratDiv(vals.C, vals.D);
  const cmp = ratCmp(leftRatio, rightRatio);
  const operator: '<' | '=' | '>' = cmp < 0 ? '<' : cmp > 0 ? '>' : '=';

  const leftNum = ratToNumber(leftRatio);
  const rightNum = ratToNumber(rightRatio);
  const adRat = ratMul(vals.A, vals.D);
  const bcRat = ratMul(vals.B, vals.C);
  const deltaRat = ratSub(adRat, bcRat);

  const simpLeft = simplifyRatio([aRaw, bRaw]);
  const simpRight = simplifyRatio([cRaw, dRaw]);
  const denom = Math.max(Math.abs(leftNum), Math.abs(rightNum));
  const diffPct = denom > 0 ? Math.abs(leftNum - rightNum) / denom : 0;

  return {
    ok: true,
    data: {
      operator,
      leftRatio,
      rightRatio,
      leftNum,
      rightNum,
      leftSimplified: simpLeft.ok ? simpLeft.data.simplifiedLabel : `${aRaw} : ${bRaw}`,
      rightSimplified: simpRight.ok ? simpRight.data.simplifiedLabel : `${cRaw} : ${dRaw}`,
      adNum: ratToNumber(adRat),
      bcNum: ratToNumber(bcRat),
      deltaNum: ratToNumber(deltaRat),
      diffPct,
    },
  };
}

export type DividerPartInput = {
  label: string;
  valueRaw: string;
};

export type DividerShare = {
  index: number;
  label: string;
  weightNum: number;
  fractionOfWhole: number;
  exactShare: number;
  roundedShare: number;
  adjustment: number;
  remainderAdjusted: boolean;
};

export type DividerResult = {
  totalNum: number;
  totalReconciled: number;
  decimals: number;
  partsSumNum: number;
  unitValueNum: number;
  reconciliationApplied: boolean;
  remainderUnits: number;
  shares: DividerShare[];
};

export type DividerResponse =
  | { ok: true; data: DividerResult }
  | { ok: false; error: InputErrorCode; index?: number };

/**
 * Splits a total amount according to N ratio parts using exact BigInt Hamilton (largest-remainder)
 * reconciliation so the rounded shares sum EXACTLY to the rounded total.
 */
export function divideByRatio(
  totalRaw: string,
  parts: readonly DividerPartInput[],
  decimals: number = 2,
): DividerResponse {
  const safeDecimals = Math.min(4, Math.max(0, Math.trunc(decimals)));
  const totalParsed = parseRational(totalRaw);
  if (!totalParsed.ok) return { ok: false, error: 'invalid_total' };
  if (totalParsed.value.num <= 0n) return { ok: false, error: 'invalid_total' };

  if (parts.length < BOUNDS.minTerms) return { ok: false, error: 'need_two_terms' };
  if (parts.length > BOUNDS.maxTerms) return { ok: false, error: 'too_many_terms' };

  const weights: Rational[] = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parseRational(parts[i].valueRaw);
    if (!p.ok) return { ok: false, error: p.error, index: i };
    if (p.value.num < 0n) return { ok: false, error: 'negative_not_allowed', index: i };
    weights.push(p.value);
  }

  let sumWeights: Rational = { num: 0n, den: 1n };
  for (const w of weights) {
    sumWeights = ratAdd(sumWeights, w);
  }
  if (sumWeights.num <= 0n) return { ok: false, error: 'all_zero' };

  const scaleBig = pow10BigInt(safeDecimals);
  const scaleNum = Number(scaleBig);
  // Exact total in scaled integer units, rounded half-away-from-zero
  const totalScaledRat = ratMul(totalParsed.value, ratFromInt(scaleBig));
  const totalUnits = (totalScaledRat.num * 2n + totalScaledRat.den) / (totalScaledRat.den * 2n);

  // Convert weights to common integer numerator ratios relative to sumWeights
  const partMeta = weights.map((w, index) => {
    const fractionRat = ratDiv(w, sumWeights);
    // Exact scaled units = totalUnits * fractionRat.num / fractionRat.den
    const numerator = totalUnits * fractionRat.num;
    const baseUnits = numerator / fractionRat.den;
    const remNum = numerator % fractionRat.den;
    return {
      index,
      w,
      fractionRat,
      baseUnits,
      remRat: ratSimplify(remNum, fractionRat.den),
      finalUnits: baseUnits,
    };
  });

  const baseSum = partMeta.reduce((acc, p) => acc + p.baseUnits, 0n);
  const leftover = Number(totalUnits - baseSum);

  if (leftover > 0) {
    const ranked = [...partMeta].sort((a, b) => {
      const remCmp = ratCmp(b.remRat, a.remRat);
      if (remCmp !== 0) return remCmp;
      const wCmp = ratCmp(b.w, a.w);
      if (wCmp !== 0) return wCmp;
      return a.index - b.index;
    });
    for (let i = 0; i < leftover; i++) {
      ranked[i].finalUnits += 1n;
    }
  }

  const shares: DividerShare[] = partMeta.map((m) => {
    const exactShare = ratToNumber(ratMul(totalParsed.value, m.fractionRat));
    const roundedShare = Number(m.finalUnits) / scaleNum;
    const baseShare = Number(m.baseUnits) / scaleNum;
    const remainderAdjusted = m.finalUnits > m.baseUnits;
    const adjustment = remainderAdjusted ? roundedShare - baseShare : 0;
    return {
      index: m.index,
      label: parts[m.index].label.trim() || String(m.index + 1),
      weightNum: ratToNumber(m.w),
      fractionOfWhole: ratToNumber(m.fractionRat),
      exactShare,
      roundedShare,
      adjustment,
      remainderAdjusted,
    };
  });

  return {
    ok: true,
    data: {
      totalNum: totalParsed.numeric,
      totalReconciled: Number(totalUnits) / scaleNum,
      decimals: safeDecimals,
      partsSumNum: ratToNumber(sumWeights),
      unitValueNum: ratToNumber(ratDiv(totalParsed.value, sumWeights)),
      reconciliationApplied: leftover > 0,
      remainderUnits: leftover,
      shares,
    },
  };
}

export type LadderRow = {
  factor: number;
  factorLabel: string;
  isCustom: boolean;
  terms: Array<{ rat: Rational; num: number; formatted: string }>;
  formattedRatio: string;
  sum: number;
};

export type LadderResult = {
  baseTerms: number[];
  baseLabel: string;
  rows: LadderRow[];
};

export type LadderResponse =
  | { ok: true; data: LadderResult }
  | { ok: false; error: InputErrorCode; index?: number };

export function buildRatioLadder(
  rawTerms: readonly string[],
  customFactorRaw: string = '',
  rounding: RoundingOption = 'auto',
): LadderResponse {
  if (rawTerms.length < BOUNDS.minTerms) return { ok: false, error: 'need_two_terms' };
  if (rawTerms.length > BOUNDS.maxTerms) return { ok: false, error: 'too_many_terms' };

  const baseParsed: Rational[] = [];
  for (let i = 0; i < rawTerms.length; i++) {
    const p = parseRational(rawTerms[i]);
    if (!p.ok) return { ok: false, error: p.error, index: i };
    if (p.value.num < 0n) return { ok: false, error: 'negative_not_allowed', index: i };
    baseParsed.push(p.value);
  }
  if (baseParsed.every((r) => r.num === 0n)) return { ok: false, error: 'all_zero' };

  const factorSpecs: Array<{ rat: Rational; num: number; isCustom: boolean }> =
    DEFAULT_LADDER_FACTORS.map((f) => {
      const p = parseRational(String(f));
      return {
        rat: p.ok ? p.value : ratFromInt(Math.round(f)),
        num: f,
        isCustom: false,
      };
    });

  const customTrim = customFactorRaw.trim();
  if (customTrim) {
    const cf = parseRational(customTrim);
    if (!cf.ok || cf.value.num <= 0n || cf.numeric > BOUNDS.maxFactor) {
      return { ok: false, error: 'invalid_factor' };
    }
    const existing = factorSpecs.find((s) => ratCmp(s.rat, cf.value) === 0);
    if (existing) {
      existing.isCustom = true;
    } else {
      factorSpecs.push({ rat: cf.value, num: cf.numeric, isCustom: true });
      factorSpecs.sort((a, b) => ratCmp(a.rat, b.rat));
    }
  }

  const rows: LadderRow[] = factorSpecs.map((fs) => {
    const scaled = baseParsed.map((base) => {
      const rat = ratMul(base, fs.rat);
      const num = ratToNumber(rat);
      return { rat, num, formatted: formatPlainDecimal(num, rounding) };
    });
    const nums: number[] = scaled.map((s) => s.num);
    const sum = nums.reduce((acc, n) => acc + n, 0);
    return {
      factor: fs.num,
      factorLabel: `×${formatPlainDecimal(fs.num, 'auto')}`,
      isCustom: fs.isCustom,
      terms: scaled,
      formattedRatio: scaled.map((s) => s.formatted).join(' : '),
      sum,
    };
  });

  const baseNums: number[] = baseParsed.map((r) => ratToNumber(r));
  const baseLabel = baseNums.map((n) => formatPlainDecimal(n, rounding)).join(' : ');

  return {
    ok: true,
    data: {
      baseTerms: baseNums,
      baseLabel,
      rows,
    },
  };
}

export function buildLadderTsv(ladder: LadderResult): string {
  const headers = ['Factor', ...ladder.baseTerms.map((_, i) => `Term ${i + 1}`), 'Sum', 'Ratio'];
  const lines = [headers.join('\t')];
  for (const row of ladder.rows) {
    lines.push([
      row.factorLabel,
      ...row.terms.map((t) => t.formatted),
      formatPlainDecimal(row.sum, 'auto'),
      row.formattedRatio,
    ].join('\t'));
  }
  return lines.join('\n');
}

export function buildLadderCsv(ladder: LadderResult): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);
  const headers = ['Factor', ...ladder.baseTerms.map((_, i) => `Term ${i + 1}`), 'Sum', 'Ratio'];
  const lines = [headers.map(esc).join(',')];
  for (const row of ladder.rows) {
    lines.push([
      row.factorLabel,
      ...row.terms.map((t) => t.formatted),
      formatPlainDecimal(row.sum, 'auto'),
      row.formattedRatio,
    ].map(esc).join(','));
  }
  return lines.join('\n');
}
