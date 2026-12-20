export type SystemSize = 2 | 3;
export type SolveMethod = 'cramer' | 'gaussian';
export type SystemClassification = 'unique' | 'infinite' | 'none';

export type Rational = {
  num: bigint;
  den: bigint;
};

export type ParseError =
  | 'empty'
  | 'invalid'
  | 'zero-denominator'
  | 'out-of-bounds'
  | 'overflow';

export type ParseResult =
  | { ok: true; value: Rational }
  | { ok: false; error: ParseError };

export type SolveError =
  | { kind: 'parse'; error: ParseError; row: number; col: number }
  | { kind: 'overflow' };

export type CofactorTerm = {
  col: number;
  coeff: Rational;
  sign: 1 | -1;
  minorMatrix: Rational[][];
  minorDet: Rational;
  termValue: Rational;
};

export type DeterminantBreakdown = {
  size: SystemSize;
  matrix: Rational[][];
  det: Rational;
  mainTerms?: [Rational, Rational];
  cofactorTerms?: CofactorTerm[];
};

export type CramerVariableStep = {
  variable: string;
  colIndex: number;
  detAi: DeterminantBreakdown;
  value: Rational | null;
};

export type CramerResult = {
  detA: DeterminantBreakdown;
  variables: CramerVariableStep[];
  canSolveUnique: boolean;
};

export type RowOpKind = 'initial' | 'swap' | 'scale' | 'eliminate';

export type GaussianStep = {
  kind: RowOpKind;
  row: number;
  targetRow?: number;
  factor?: Rational;
  matrix: Rational[][];
};

export type ParametricTerm = {
  param: string;
  coeff: Rational;
};

export type ParametricVariable = {
  variable: string;
  isFree: boolean;
  constant: Rational;
  terms: ParametricTerm[];
  expression: string;
};

export type GeometricKind =
  | 'intersecting-lines'
  | 'parallel-lines'
  | 'coincident-lines'
  | 'contradictory-equation'
  | 'all-plane'
  | 'unique-point-3d'
  | 'line-in-3d'
  | 'plane-in-3d'
  | 'inconsistent-planes'
  | 'all-space';

export type VerificationTerm = {
  variable: string;
  coeff: Rational;
  value: Rational;
  product: Rational;
};

export type VerificationRow = {
  row: number;
  equation: string;
  terms: VerificationTerm[];
  lhs: Rational;
  rhs: Rational;
  residual: Rational;
  satisfied: boolean;
};

export type SolutionVariable = {
  variable: string;
  exact: Rational;
  fractionText: string;
  decimalText: string;
  isExactDecimal: boolean;
  numericValue: number;
};

export type LinearSystemSolution = {
  size: SystemSize;
  variables: string[];
  coefficients: Rational[][];
  rhs: Rational[];
  equations: string[];
  classification: SystemClassification;
  geometricKind: GeometricKind;
  rank: number;
  nullity: number;
  detA: Rational;
  solution: SolutionVariable[] | null;
  parametric: ParametricVariable[] | null;
  freeParams: string[];
  samplePoint: Rational[] | null;
  contradictionRow: number | null;
  contradictionRhs: Rational | null;
  cramer: CramerResult;
  gaussianSteps: GaussianStep[];
  verification: VerificationRow[];
};

export type SolveResult =
  | { ok: true; data: LinearSystemSolution }
  | { ok: false; error: SolveError };

export type PlotTick = {
  value: number;
  pos: number;
  label: string;
};

export type PlotLine = {
  index: number;
  equation: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  valid: boolean;
};

export type Plot2DData = {
  width: number;
  height: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xTicks: PlotTick[];
  yTicks: PlotTick[];
  xAxisY: number | null;
  yAxisX: number | null;
  lines: PlotLine[];
  intersection: { x: number; y: number; mathX: number; mathY: number; label: string } | null;
};

export type HeatmapCell = {
  row: number;
  col: number;
  value: Rational;
  text: string;
  sign: 'positive' | 'negative' | 'zero';
  intensity: number;
};

export const MAX_ABS_VALUE = 1_000_000_000;
const MAX_DIGITS_GUARD = 80;
const MAX_ABS_BIG = BigInt(MAX_ABS_VALUE);
const MAX_EXPONENT_ABS = 12;

export const ZERO: Rational = { num: BigInt(0), den: BigInt(1) };
export const ONE: Rational = { num: BigInt(1), den: BigInt(1) };
export const NEG_ONE: Rational = { num: BigInt(-1), den: BigInt(1) };
const TWO_BIG = BigInt(2);
const FIVE_BIG = BigInt(5);
const TEN_BIG = BigInt(10);

export function getVariableNames(size: SystemSize): string[] {
  return size === 2 ? ['x', 'y'] : ['x', 'y', 'z'];
}

export function absBigInt(n: bigint): bigint {
  return n < ZERO.num ? -n : n;
}

export function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = absBigInt(a);
  let y = absBigInt(b);
  while (y !== ZERO.num) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === ZERO.num ? ONE.num : x;
}

function isRationalWithinGuard(r: Rational): boolean {
  return (
    absBigInt(r.num).toString().length <= MAX_DIGITS_GUARD &&
    r.den.toString().length <= MAX_DIGITS_GUARD
  );
}

export function makeRational(num: bigint, den: bigint): Rational | null {
  if (den === ZERO.num) return null;
  if (num === ZERO.num) return { num: ZERO.num, den: ONE.num };
  let n = num;
  let d = den;
  if (d < ZERO.num) {
    n = -n;
    d = -d;
  }
  const g = gcdBigInt(n, d);
  const result: Rational = { num: n / g, den: d / g };
  if (!isRationalWithinGuard(result)) return null;
  return result;
}

export function ratFromInt(n: number): Rational {
  return { num: BigInt(n), den: ONE.num };
}

export function ratIsZero(r: Rational): boolean {
  return r.num === ZERO.num;
}

export function ratIsOne(r: Rational): boolean {
  return r.num === ONE.num && r.den === ONE.num;
}

export function ratIsNegOne(r: Rational): boolean {
  return r.num === NEG_ONE.num && r.den === ONE.num;
}

export function ratEq(a: Rational, b: Rational): boolean {
  return a.num === b.num && a.den === b.den;
}

export function ratNeg(r: Rational): Rational {
  return r.num === ZERO.num ? ZERO : { num: -r.num, den: r.den };
}

export function ratAbs(r: Rational): Rational {
  return r.num < ZERO.num ? { num: -r.num, den: r.den } : r;
}

export function ratAdd(a: Rational, b: Rational): Rational | null {
  return makeRational(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function ratSub(a: Rational, b: Rational): Rational | null {
  return makeRational(a.num * b.den - b.num * a.den, a.den * b.den);
}

export function ratMul(a: Rational, b: Rational): Rational | null {
  return makeRational(a.num * b.num, a.den * b.den);
}

export function ratDiv(a: Rational, b: Rational): Rational | null {
  if (b.num === ZERO.num) return null;
  return makeRational(a.num * b.den, a.den * b.num);
}

export function ratCompare(a: Rational, b: Rational): number {
  const lhs = a.num * b.den;
  const rhs = b.num * a.den;
  if (lhs < rhs) return -1;
  if (lhs > rhs) return 1;
  return 0;
}

export function ratToNumber(r: Rational): number {
  if (r.num === ZERO.num) return 0;
  const numStr = absBigInt(r.num).toString();
  const denStr = r.den.toString();
  if (numStr.length <= 15 && denStr.length <= 15) {
    return Number(r.num) / Number(r.den);
  }
  const scaleDigits = 18;
  const sign = r.num < ZERO.num ? -1 : 1;
  const scaledNum = absBigInt(r.num) * TEN_BIG ** BigInt(scaleDigits);
  const quotient = scaledNum / r.den;
  return sign * (Number(quotient) / 10 ** scaleDigits);
}

export function isTerminatingDecimal(r: Rational, maxDecimals = 6): boolean {
  let d = r.den;
  let twos = 0;
  let fives = 0;
  while (d % TWO_BIG === ZERO.num) {
    d /= TWO_BIG;
    twos += 1;
  }
  while (d % FIVE_BIG === ZERO.num) {
    d /= FIVE_BIG;
    fives += 1;
  }
  if (d !== ONE.num) return false;
  return Math.max(twos, fives) <= maxDecimals;
}

export function formatRationalFraction(r: Rational): string {
  if (r.num === ZERO.num) return '0';
  if (r.den === ONE.num) return r.num.toString();
  return `${r.num.toString()}/${r.den.toString()}`;
}

export function formatRationalDecimal(r: Rational, maxDecimals = 6): string {
  if (r.num === ZERO.num) return '0';
  const sign = r.num < ZERO.num ? '-' : '';
  const absNum = absBigInt(r.num);
  const scale = TEN_BIG ** BigInt(maxDecimals);
  // Half-away-from-zero rounding on exact BigInt arithmetic
  const scaledTimesTwo = absNum * scale * TWO_BIG;
  const q = scaledTimesTwo / (r.den * TWO_BIG);
  const rem = scaledTimesTwo % (r.den * TWO_BIG);
  const rounded = rem >= r.den ? q + ONE.num : q;
  if (rounded === ZERO.num) return '0';
  const intPart = rounded / scale;
  const fracPart = rounded % scale;
  if (fracPart === ZERO.num) return `${sign}${intPart.toString()}`;
  const fracStr = fracPart.toString().padStart(maxDecimals, '0').replace(/0+$/, '');
  return `${sign}${intPart.toString()}.${fracStr}`;
}

function parseDecimalToRational(raw: string): ParseResult {
  const s = raw.trim();
  const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(s);
  if (!match) return { ok: false, error: 'invalid' };

  const sign = match[1] === '-' ? NEG_ONE.num : ONE.num;
  const intPart = match[2] ?? '0';
  const fracPart = match[3] ?? match[4] ?? '';
  const expStr = match[5];

  let exp = 0;
  if (expStr !== undefined) {
    const parsedExp = Number(expStr);
    if (!Number.isInteger(parsedExp) || Math.abs(parsedExp) > MAX_EXPONENT_ABS) {
      return { ok: false, error: 'out-of-bounds' };
    }
    exp = parsedExp;
  }

  const digits = `${intPart}${fracPart}`;
  if (digits.length > 30) return { ok: false, error: 'overflow' };

  const rawNum = BigInt(digits) * sign;
  const netExp = exp - fracPart.length;

  let num = rawNum;
  let den = ONE.num;
  if (netExp >= 0) {
    if (netExp > 24) return { ok: false, error: 'out-of-bounds' };
    num = rawNum * TEN_BIG ** BigInt(netExp);
  } else {
    const posExp = -netExp;
    if (posExp > 30) return { ok: false, error: 'overflow' };
    den = TEN_BIG ** BigInt(posExp);
  }

  const r = makeRational(num, den);
  if (!r) return { ok: false, error: 'overflow' };

  if (absBigInt(r.num) > r.den * MAX_ABS_BIG) {
    return { ok: false, error: 'out-of-bounds' };
  }
  return { ok: true, value: r };
}

export function parseRational(raw: string): ParseResult {
  const trimmed = raw.trim().replace(/\u2212/g, '-');
  if (!trimmed) return { ok: false, error: 'empty' };

  if (trimmed.includes('/')) {
    const parts = trimmed.split('/');
    if (parts.length !== 2) return { ok: false, error: 'invalid' };
    const left = parseDecimalToRational(parts[0]);
    if (!left.ok) return left;
    const right = parseDecimalToRational(parts[1]);
    if (!right.ok) return right;
    if (ratIsZero(right.value)) return { ok: false, error: 'zero-denominator' };
    const value = ratDiv(left.value, right.value);
    if (!value) return { ok: false, error: 'overflow' };
    if (absBigInt(value.num) > value.den * MAX_ABS_BIG) {
      return { ok: false, error: 'out-of-bounds' };
    }
    return { ok: true, value };
  }

  return parseDecimalToRational(trimmed);
}

function formatCoeffForEquation(r: Rational, isFirst: boolean): string {
  const absR = ratAbs(r);
  const absText = absR.den === ONE.num ? absR.num.toString() : `(${formatRationalFraction(absR)})`;
  if (isFirst) {
    if (ratIsOne(absR)) return r.num < ZERO.num ? '-' : '';
    return r.num < ZERO.num ? `-${absText}` : absText;
  }
  const op = r.num < ZERO.num ? ' - ' : ' + ';
  if (ratIsOne(absR)) return op;
  return `${op}${absText}`;
}

export function formatEquation(coeffs: Rational[], rhs: Rational, vars: string[]): string {
  const parts: string[] = [];
  for (let i = 0; i < coeffs.length; i++) {
    const c = coeffs[i];
    if (ratIsZero(c)) continue;
    const prefix = formatCoeffForEquation(c, parts.length === 0);
    parts.push(`${prefix}${vars[i]}`);
  }
  const lhs = parts.length > 0 ? parts.join('') : '0';
  return `${lhs} = ${formatRationalFraction(rhs)}`;
}

export function formatCoeffFactor(r: Rational): string {
  if (r.den === ONE.num) {
    return r.num < ZERO.num ? `(${r.num.toString()})` : r.num.toString();
  }
  return `(${formatRationalFraction(r)})`;
}

function cloneMatrix(matrix: Rational[][]): Rational[][] {
  return matrix.map((row) => row.map((cell) => ({ num: cell.num, den: cell.den })));
}

function computeDeterminant2x2(m: Rational[][]): DeterminantBreakdown | null {
  const p1 = ratMul(m[0][0], m[1][1]);
  const p2 = ratMul(m[0][1], m[1][0]);
  if (!p1 || !p2) return null;
  const det = ratSub(p1, p2);
  if (!det) return null;
  return {
    size: 2,
    matrix: cloneMatrix(m),
    det,
    mainTerms: [p1, p2],
  };
}

function minorOf3x3(m: Rational[][], skipRow: number, skipCol: number): Rational[][] {
  const minor: Rational[][] = [];
  for (let r = 0; r < 3; r++) {
    if (r === skipRow) continue;
    const row: Rational[] = [];
    for (let c = 0; c < 3; c++) {
      if (c === skipCol) continue;
      row.push(m[r][c]);
    }
    minor.push(row);
  }
  return minor;
}

export function computeDeterminant(matrix: Rational[][], size: SystemSize): DeterminantBreakdown | null {
  if (size === 2) {
    return computeDeterminant2x2(matrix);
  }
  const cofactorTerms: CofactorTerm[] = [];
  let running: Rational = ZERO;

  for (let c = 0; c < 3; c++) {
    const sign: 1 | -1 = c % 2 === 0 ? 1 : -1;
    const coeff = matrix[0][c];
    const minorMatrix = minorOf3x3(matrix, 0, c);
    const minorBreakdown = computeDeterminant2x2(minorMatrix);
    if (!minorBreakdown) return null;
    const signedCoeff = sign === 1 ? coeff : ratNeg(coeff);
    const termValue = ratMul(signedCoeff, minorBreakdown.det);
    if (!termValue) return null;
    const nextRunning = ratAdd(running, termValue);
    if (!nextRunning) return null;
    running = nextRunning;
    cofactorTerms.push({
      col: c,
      coeff,
      sign,
      minorMatrix: cloneMatrix(minorMatrix),
      minorDet: minorBreakdown.det,
      termValue,
    });
  }

  return {
    size: 3,
    matrix: cloneMatrix(matrix),
    det: running,
    cofactorTerms,
  };
}

function replaceColumn(matrix: Rational[][], colIndex: number, colValues: Rational[]): Rational[][] {
  return matrix.map((row, r) =>
    row.map((val, c) => (c === colIndex ? colValues[r] : val)),
  );
}

function runGaussianElimination(
  coefficients: Rational[][],
  rhs: Rational[],
  size: SystemSize,
): { rref: Rational[][]; steps: GaussianStep[] } | null {
  const aug: Rational[][] = coefficients.map((row, r) => [
    ...row.map((v) => ({ num: v.num, den: v.den })),
    { num: rhs[r].num, den: rhs[r].den },
  ]);

  const steps: GaussianStep[] = [
    { kind: 'initial', row: 1, matrix: cloneMatrix(aug) },
  ];

  let pivotRow = 0;
  for (let col = 0; col < size && pivotRow < size; col++) {
    let found = -1;
    for (let r = pivotRow; r < size; r++) {
      if (!ratIsZero(aug[r][col])) {
        found = r;
        break;
      }
    }
    if (found === -1) continue;

    if (found !== pivotRow) {
      const temp = aug[pivotRow];
      aug[pivotRow] = aug[found];
      aug[found] = temp;
      steps.push({
        kind: 'swap',
        row: pivotRow + 1,
        targetRow: found + 1,
        matrix: cloneMatrix(aug),
      });
    }

    const pivotVal = aug[pivotRow][col];
    if (!ratIsOne(pivotVal)) {
      const scaleFactor = ratDiv(ONE, pivotVal);
      if (!scaleFactor) return null;
      for (let c = col; c <= size; c++) {
        const nextVal = ratMul(aug[pivotRow][c], scaleFactor);
        if (!nextVal) return null;
        aug[pivotRow][c] = nextVal;
      }
      steps.push({
        kind: 'scale',
        row: pivotRow + 1,
        factor: scaleFactor,
        matrix: cloneMatrix(aug),
      });
    }

    for (let r = 0; r < size; r++) {
      if (r === pivotRow) continue;
      const factor = aug[r][col];
      if (ratIsZero(factor)) continue;
      for (let c = col; c <= size; c++) {
        const prod = ratMul(factor, aug[pivotRow][c]);
        if (!prod) return null;
        const diff = ratSub(aug[r][c], prod);
        if (!diff) return null;
        aug[r][c] = diff;
      }
      steps.push({
        kind: 'eliminate',
        row: r + 1,
        targetRow: pivotRow + 1,
        factor,
        matrix: cloneMatrix(aug),
      });
    }

    pivotRow += 1;
  }

  return { rref: aug, steps };
}

function formatParametricExpression(
  constant: Rational,
  terms: ParametricTerm[],
): string {
  const parts: string[] = [];
  if (!ratIsZero(constant)) {
    parts.push(formatRationalFraction(constant));
  }
  for (const term of terms) {
    if (ratIsZero(term.coeff)) continue;
    const prefix = formatCoeffForEquation(term.coeff, parts.length === 0);
    parts.push(`${prefix}${term.param}`);
  }
  return parts.length > 0 ? parts.join('') : '0';
}

function buildParametricSolution(
  rref: Rational[][],
  size: SystemSize,
  vars: string[],
): { parametric: ParametricVariable[]; freeParams: string[]; samplePoint: Rational[]; rank: number } {
  const pivotColToRow = new Map<number, number>();
  const pivotCols = new Set<number>();

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!ratIsZero(rref[r][c])) {
        pivotColToRow.set(c, r);
        pivotCols.add(c);
        break;
      }
    }
  }

  const freeColIndices: number[] = [];
  for (let c = 0; c < size; c++) {
    if (!pivotCols.has(c)) freeColIndices.push(c);
  }

  const paramNamesPool = freeColIndices.length === 1 ? ['t'] : freeColIndices.length === 2 ? ['s', 't'] : ['r', 's', 't'];
  const colToParam = new Map<number, string>();
  const freeParams: string[] = [];
  freeColIndices.forEach((col, i) => {
    const pName = paramNamesPool[i];
    colToParam.set(col, pName);
    freeParams.push(pName);
  });

  const parametric: ParametricVariable[] = [];
  const samplePoint: Rational[] = [];

  for (let c = 0; c < size; c++) {
    const variable = vars[c];
    if (!pivotCols.has(c)) {
      const pName = colToParam.get(c) ?? 't';
      parametric.push({
        variable,
        isFree: true,
        constant: ZERO,
        terms: [{ param: pName, coeff: ONE }],
        expression: pName,
      });
      samplePoint.push(ZERO);
    } else {
      const row = pivotColToRow.get(c) ?? 0;
      const constant = rref[row][size];
      const terms: ParametricTerm[] = [];
      for (const freeCol of freeColIndices) {
        const coeff = rref[row][freeCol];
        if (!ratIsZero(coeff)) {
          terms.push({
            param: colToParam.get(freeCol) ?? 't',
            coeff: ratNeg(coeff),
          });
        }
      }
      parametric.push({
        variable,
        isFree: false,
        constant,
        terms,
        expression: formatParametricExpression(constant, terms),
      });
      samplePoint.push(constant);
    }
  }

  return {
    parametric,
    freeParams,
    samplePoint,
    rank: pivotCols.size,
  };
}

function buildVerification(
  coefficients: Rational[][],
  rhs: Rational[],
  vars: string[],
  equations: string[],
  point: Rational[],
): VerificationRow[] | null {
  const rows: VerificationRow[] = [];
  for (let r = 0; r < coefficients.length; r++) {
    const terms: VerificationTerm[] = [];
    let lhs: Rational = ZERO;
    for (let c = 0; c < coefficients[r].length; c++) {
      const product = ratMul(coefficients[r][c], point[c]);
      if (!product) return null;
      const nextLhs = ratAdd(lhs, product);
      if (!nextLhs) return null;
      lhs = nextLhs;
      terms.push({
        variable: vars[c],
        coeff: coefficients[r][c],
        value: point[c],
        product,
      });
    }
    const residual = ratSub(lhs, rhs[r]);
    if (!residual) return null;
    rows.push({
      row: r + 1,
      equation: equations[r],
      terms,
      lhs,
      rhs: rhs[r],
      residual,
      satisfied: ratIsZero(residual),
    });
  }
  return rows;
}

export function solveLinearSystemFromRationals(
  size: SystemSize,
  coefficients: Rational[][],
  rhs: Rational[],
): SolveResult {
  const vars = getVariableNames(size);
  const equations = coefficients.map((row, i) => formatEquation(row, rhs[i], vars));

  const detA = computeDeterminant(coefficients, size);
  if (!detA) return { ok: false, error: { kind: 'overflow' } };

  const cramerVars: CramerVariableStep[] = [];
  const canSolveUnique = !ratIsZero(detA.det);

  for (let c = 0; c < size; c++) {
    const replaced = replaceColumn(coefficients, c, rhs);
    const detAi = computeDeterminant(replaced, size);
    if (!detAi) return { ok: false, error: { kind: 'overflow' } };
    let value: Rational | null = null;
    if (canSolveUnique) {
      value = ratDiv(detAi.det, detA.det);
      if (!value) return { ok: false, error: { kind: 'overflow' } };
    }
    cramerVars.push({
      variable: vars[c],
      colIndex: c,
      detAi,
      value,
    });
  }

  const cramer: CramerResult = {
    detA,
    variables: cramerVars,
    canSolveUnique,
  };

  const gaussian = runGaussianElimination(coefficients, rhs, size);
  if (!gaussian) return { ok: false, error: { kind: 'overflow' } };

  const { rref, steps } = gaussian;

  let contradictionRow: number | null = null;
  let contradictionRhs: Rational | null = null;
  let rank = 0;

  for (let r = 0; r < size; r++) {
    let allZero = true;
    for (let c = 0; c < size; c++) {
      if (!ratIsZero(rref[r][c])) {
        allZero = false;
        break;
      }
    }
    if (allZero) {
      if (!ratIsZero(rref[r][size]) && contradictionRow === null) {
        contradictionRow = r + 1;
        contradictionRhs = rref[r][size];
      }
    } else {
      rank += 1;
    }
  }

  let classification: SystemClassification;
  let geometricKind: GeometricKind;
  let solution: SolutionVariable[] | null = null;
  let parametric: ParametricVariable[] | null = null;
  let freeParams: string[] = [];
  let samplePoint: Rational[] | null = null;
  let verification: VerificationRow[] = [];

  if (contradictionRow !== null) {
    classification = 'none';
    if (size === 2) {
      geometricKind = rank === 0 ? 'contradictory-equation' : 'parallel-lines';
    } else {
      geometricKind = 'inconsistent-planes';
    }
  } else if (rank === size) {
    classification = 'unique';
    geometricKind = size === 2 ? 'intersecting-lines' : 'unique-point-3d';
    const point: Rational[] = [];
    solution = vars.map((variable, idx) => {
      const exact = rref[idx][size];
      point.push(exact);
      return {
        variable,
        exact,
        fractionText: formatRationalFraction(exact),
        decimalText: formatRationalDecimal(exact, 6),
        isExactDecimal: isTerminatingDecimal(exact, 6),
        numericValue: ratToNumber(exact),
      };
    });
    const verified = buildVerification(coefficients, rhs, vars, equations, point);
    if (!verified) return { ok: false, error: { kind: 'overflow' } };
    verification = verified;
  } else {
    classification = 'infinite';
    const paramData = buildParametricSolution(rref, size, vars);
    parametric = paramData.parametric;
    freeParams = paramData.freeParams;
    samplePoint = paramData.samplePoint;
    if (size === 2) {
      geometricKind = rank === 0 ? 'all-plane' : 'coincident-lines';
    } else {
      geometricKind = rank === 0 ? 'all-space' : rank === 1 ? 'plane-in-3d' : 'line-in-3d';
    }
    const verified = buildVerification(coefficients, rhs, vars, equations, samplePoint);
    if (!verified) return { ok: false, error: { kind: 'overflow' } };
    verification = verified;
  }

  return {
    ok: true,
    data: {
      size,
      variables: vars,
      coefficients: cloneMatrix(coefficients),
      rhs: rhs.map((v) => ({ num: v.num, den: v.den })),
      equations,
      classification,
      geometricKind,
      rank,
      nullity: size - rank,
      detA: detA.det,
      solution,
      parametric,
      freeParams,
      samplePoint,
      contradictionRow,
      contradictionRhs,
      cramer,
      gaussianSteps: steps,
      verification,
    },
  };
}

export function solveLinearSystem(
  size: SystemSize,
  matrixInput: string[][],
  rhsInput: string[],
): SolveResult {
  const coefficients: Rational[][] = [];
  const rhs: Rational[] = [];

  for (let r = 0; r < size; r++) {
    const rowVals: Rational[] = [];
    for (let c = 0; c < size; c++) {
      const parsed = parseRational(matrixInput[r]?.[c] ?? '');
      if (!parsed.ok) {
        return { ok: false, error: { kind: 'parse', error: parsed.error, row: r, col: c } };
      }
      rowVals.push(parsed.value);
    }
    coefficients.push(rowVals);

    const parsedRhs = parseRational(rhsInput[r] ?? '');
    if (!parsedRhs.ok) {
      return { ok: false, error: { kind: 'parse', error: parsedRhs.error, row: r, col: size } };
    }
    rhs.push(parsedRhs.value);
  }

  return solveLinearSystemFromRationals(size, coefficients, rhs);
}

function niceStep(span: number, targetTicks: number): number {
  const raw = span / Math.max(targetTicks, 1);
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const pow = Math.floor(Math.log10(raw));
  const base = 10 ** pow;
  const normalized = raw / base;
  if (normalized <= 1) return base;
  if (normalized <= 2) return 2 * base;
  if (normalized <= 5) return 5 * base;
  return 10 * base;
}

function formatTickValue(val: number): string {
  const cleaned = Math.abs(val) < 1e-10 ? 0 : val;
  if (Math.abs(cleaned) >= 1e5 || (Math.abs(cleaned) > 0 && Math.abs(cleaned) < 1e-3)) {
    return cleaned.toExponential(1);
  }
  return Number(cleaned.toFixed(4)).toString();
}

function clipLineToBox(
  a: number,
  b: number,
  c: number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
): { x1: number; y1: number; x2: number; y2: number } | null {
  if (Math.abs(a) < 1e-12 && Math.abs(b) < 1e-12) return null;

  const eps = 1e-9;
  const candidates: Array<{ x: number; y: number }> = [];

  if (Math.abs(b) >= 1e-12) {
    const yAtLeft = (c - a * xMin) / b;
    if (yAtLeft >= yMin - eps && yAtLeft <= yMax + eps) {
      candidates.push({ x: xMin, y: yAtLeft });
    }
    const yAtRight = (c - a * xMax) / b;
    if (yAtRight >= yMin - eps && yAtRight <= yMax + eps) {
      candidates.push({ x: xMax, y: yAtRight });
    }
  }
  if (Math.abs(a) >= 1e-12) {
    const xAtBottom = (c - b * yMin) / a;
    if (xAtBottom >= xMin - eps && xAtBottom <= xMax + eps) {
      candidates.push({ x: xAtBottom, y: yMin });
    }
    const xAtTop = (c - b * yMax) / a;
    if (xAtTop >= xMin - eps && xAtTop <= xMax + eps) {
      candidates.push({ x: xAtTop, y: yMax });
    }
  }

  // Deduplicate corners
  const unique: Array<{ x: number; y: number }> = [];
  for (const pt of candidates) {
    if (!unique.some((u) => Math.hypot(u.x - pt.x, u.y - pt.y) < 1e-7)) {
      unique.push(pt);
    }
  }
  if (unique.length < 2) return null;
  return {
    x1: unique[0].x,
    y1: unique[0].y,
    x2: unique[1].x,
    y2: unique[1].y,
  };
}

export function compute2DPlot(
  sol: LinearSystemSolution,
  width = 440,
  height = 300,
): Plot2DData | null {
  if (sol.size !== 2) return null;

  const plotLeft = 44;
  const plotRight = width - 16;
  const plotTop = 16;
  const plotBottom = height - 30;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  let centerX = 0;
  let centerY = 0;
  let halfSpan = 5;

  if (sol.classification === 'unique' && sol.solution) {
    const ix = sol.solution[0].numericValue;
    const iy = sol.solution[1].numericValue;
    if (Number.isFinite(ix) && Number.isFinite(iy)) {
      centerX = ix;
      centerY = iy;
      const distFromOrigin = Math.max(Math.abs(ix), Math.abs(iy));
      halfSpan = Math.max(4, Math.min(Math.max(distFromOrigin * 1.4, 5), 1e9));
      // Keep origin visible when intersection is reasonably close
      if (distFromOrigin <= 12) {
        centerX = ix / 2;
        centerY = iy / 2;
        halfSpan = Math.max(5, Math.max(Math.abs(ix), Math.abs(iy)) * 0.95 + 2.5);
      }
    }
  } else {
    // Collect intercepts so parallel/coincident lines sit nicely inside the frame
    const interest: number[] = [];
    for (let r = 0; r < 2; r++) {
      const a = ratToNumber(sol.coefficients[r][0]);
      const b = ratToNumber(sol.coefficients[r][1]);
      const c = ratToNumber(sol.rhs[r]);
      if (Math.abs(a) > 1e-12) interest.push(Math.abs(c / a));
      if (Math.abs(b) > 1e-12) interest.push(Math.abs(c / b));
    }
    const maxIntercept = interest.filter((v) => Number.isFinite(v) && v < 1e6);
    if (maxIntercept.length > 0) {
      const largest = Math.max(...maxIntercept);
      halfSpan = Math.max(5, Math.min(largest * 1.5 + 1, 1e6));
    }
  }

  // Keep square-ish scale
  const aspect = plotW / plotH;
  const halfY = halfSpan;
  const halfX = halfSpan * aspect;

  const xMin = centerX - halfX;
  const xMax = centerX + halfX;
  const yMin = centerY - halfY;
  const yMax = centerY + halfY;

  const mapX = (x: number): number => plotLeft + ((x - xMin) / (xMax - xMin)) * plotW;
  const mapY = (y: number): number => plotBottom - ((y - yMin) / (yMax - yMin)) * plotH;

  const xStep = niceStep(xMax - xMin, 6);
  const yStep = niceStep(yMax - yMin, 5);

  const xTicks: PlotTick[] = [];
  const startX = Math.ceil(xMin / xStep) * xStep;
  for (let x = startX; x <= xMax + xStep * 1e-6; x += xStep) {
    const pos = mapX(x);
    if (pos >= plotLeft - 1 && pos <= plotRight + 1) {
      xTicks.push({ value: x, pos, label: formatTickValue(x) });
    }
  }

  const yTicks: PlotTick[] = [];
  const startY = Math.ceil(yMin / yStep) * yStep;
  for (let y = startY; y <= yMax + yStep * 1e-6; y += yStep) {
    const pos = mapY(y);
    if (pos >= plotTop - 1 && pos <= plotBottom + 1) {
      yTicks.push({ value: y, pos, label: formatTickValue(y) });
    }
  }

  const xAxisY = yMin <= 0 && yMax >= 0 ? mapY(0) : null;
  const yAxisX = xMin <= 0 && xMax >= 0 ? mapX(0) : null;

  const lines: PlotLine[] = [0, 1].map((idx) => {
    const a = ratToNumber(sol.coefficients[idx][0]);
    const b = ratToNumber(sol.coefficients[idx][1]);
    const c = ratToNumber(sol.rhs[idx]);
    const seg = clipLineToBox(a, b, c, xMin, xMax, yMin, yMax);
    if (!seg) {
      return {
        index: idx,
        equation: sol.equations[idx],
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 0,
        valid: false,
      };
    }
    return {
      index: idx,
      equation: sol.equations[idx],
      x1: mapX(seg.x1),
      y1: mapY(seg.y1),
      x2: mapX(seg.x2),
      y2: mapY(seg.y2),
      valid: true,
    };
  });

  let intersection: Plot2DData['intersection'] = null;
  if (sol.classification === 'unique' && sol.solution) {
    const mathX = sol.solution[0].numericValue;
    const mathY = sol.solution[1].numericValue;
    if (Number.isFinite(mathX) && Number.isFinite(mathY)) {
      intersection = {
        x: mapX(mathX),
        y: mapY(mathY),
        mathX,
        mathY,
        label: `(${sol.solution[0].fractionText}, ${sol.solution[1].fractionText})`,
      };
    }
  }

  return {
    width,
    height,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
    xMin,
    xMax,
    yMin,
    yMax,
    xTicks,
    yTicks,
    xAxisY,
    yAxisX,
    lines,
    intersection,
  };
}

export function computeMatrixHeatmap(matrix: Rational[][]): HeatmapCell[][] {
  let maxAbs = 0;
  for (const row of matrix) {
    for (const val of row) {
      const n = Math.abs(ratToNumber(val));
      if (Number.isFinite(n) && n > maxAbs) maxAbs = n;
    }
  }

  return matrix.map((row, r) =>
    row.map((val, c) => {
      const n = ratToNumber(val);
      const sign: HeatmapCell['sign'] = ratIsZero(val) ? 'zero' : val.num > ZERO.num ? 'positive' : 'negative';
      const intensity = maxAbs > 0 && Number.isFinite(n) ? Math.min(1, Math.abs(n) / maxAbs) : 0;
      return {
        row: r,
        col: c,
        value: val,
        text: formatRationalFraction(val),
        sign,
        intensity,
      };
    }),
  );
}
