export type Matrix = number[][];

export type MatrixSize = 1 | 2 | 3 | 4 | 5;

export type SingleMatrixOp = 'det' | 'inv' | 'transpose' | 'trace' | 'rank' | 'rref' | 'scalar';

export type TwoMatrixOp = 'add' | 'sub' | 'mul';

export type MatrixOp = SingleMatrixOp | TwoMatrixOp;

export type MatrixErrorCode =
  | 'invalidSize'
  | 'invalidCell'
  | 'invalidScalar'
  | 'notSquare'
  | 'singular'
  | 'dimensionMismatchAdd'
  | 'dimensionMismatchSub'
  | 'dimensionMismatchMul'
  | 'nonFiniteResult';

export type MatrixResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: MatrixErrorCode; error: string };

export type RrefValue = {
  matrix: Matrix;
  rank: number;
  pivotCols: number[];
};

export type MatrixPresetId = 'invertible3' | 'identity3' | 'rotation2d' | 'singular3';

export type MatrixPreset = {
  id: MatrixPresetId;
  matrix: Matrix;
};

export const MIN_SIZE: MatrixSize = 1;
export const MAX_SIZE: MatrixSize = 5;
export const DEFAULT_SIZE: MatrixSize = 3;
export const MAX_ABS_VALUE = 1e9;
export const EPSILON = 1e-12;

export const DEFAULT_MATRIX_A: Matrix = [
  [2, 1, 1],
  [1, 3, 2],
  [1, 0, 0],
];

export const DEFAULT_MATRIX_B: Matrix = [
  [1, 2, 0],
  [0, 1, 3],
  [2, 0, 1],
];

export const MATRIX_PRESETS: readonly MatrixPreset[] = [
  {
    id: 'invertible3',
    matrix: [
      [2, 1, 1],
      [1, 3, 2],
      [1, 0, 0],
    ],
  },
  {
    id: 'identity3',
    matrix: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
  },
  {
    id: 'rotation2d',
    matrix: [
      [0, -1],
      [1, 0],
    ],
  },
  {
    id: 'singular3',
    matrix: [
      [1, 2, 3],
      [4, 5, 6],
      [7, 8, 9],
    ],
  },
];

const NUMBER_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

// A grouped thousand such as 1,000 is ambiguous, so it stays invalid rather than being read as 1.
const GROUPED_THOUSAND = /^[+-]?[1-9]\d{0,2},\d{3}$/;

// Decimal keypads in many locales offer only a comma.
function normalizeNumberInput(raw: string): string {
  const trimmed = raw.trim();
  return GROUPED_THOUSAND.test(trimmed) ? trimmed : trimmed.replace(',', '.');
}

// Snaps floating-point noise to a nearby integer, but never turns a small non-zero value into 0.
function snapInteger(value: number): number {
  return Math.round(value) === 0 ? value : cleanNumber(value);
}

function fail<T>(code: MatrixErrorCode, error: string): MatrixResult<T> {
  return { ok: false, code, error };
}

export function isTwoMatrixOp(op: MatrixOp): op is TwoMatrixOp {
  return op === 'add' || op === 'sub' || op === 'mul';
}

export function cleanNumber(value: number, eps = EPSILON): number {
  if (!Number.isFinite(value)) return value;
  if (Math.abs(value) <= eps) return 0;
  const rounded = Math.round(value);
  if (Math.abs(value - rounded) <= eps) return rounded === 0 ? 0 : rounded;
  return value === 0 ? 0 : value;
}

export function cloneMatrix(m: Matrix): Matrix {
  return m.map((row) => row.slice());
}

export function matrixToGrid(m: Matrix): string[][] {
  return m.map((row) => row.map((v) => formatNumber(v, 8)));
}

export function resizeMatrix(m: Matrix, rows: number, cols: number): Matrix {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => (m[r] && m[r][c] !== undefined ? m[r][c] : 0)),
  );
}

export function resizeGrid(grid: string[][], rows: number, cols: number): string[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => (grid[r] && grid[r][c] !== undefined ? grid[r][c] : '0')),
  );
}

export function parseCellValue(raw: string): MatrixResult<number> {
  const trimmed = normalizeNumberInput(raw);
  if (!trimmed || !NUMBER_PATTERN.test(trimmed)) {
    return fail('invalidCell', `Invalid number: "${raw}".`);
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || Math.abs(num) > MAX_ABS_VALUE) {
    return fail('invalidCell', `Value must be between -${MAX_ABS_VALUE} and ${MAX_ABS_VALUE}.`);
  }
  return { ok: true, value: cleanNumber(num) };
}

export function parseScalarValue(raw: string): MatrixResult<number> {
  const trimmed = normalizeNumberInput(raw);
  if (!trimmed || !NUMBER_PATTERN.test(trimmed)) {
    return fail('invalidScalar', `Invalid scalar value: "${raw}".`);
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || Math.abs(num) > MAX_ABS_VALUE) {
    return fail('invalidScalar', `Scalar must be between -${MAX_ABS_VALUE} and ${MAX_ABS_VALUE}.`);
  }
  return { ok: true, value: cleanNumber(num) };
}

export function validateMatrix(m: Matrix): MatrixResult<{ rows: number; cols: number; data: Matrix }> {
  if (!Array.isArray(m) || m.length < MIN_SIZE || m.length > MAX_SIZE) {
    return fail('invalidSize', `Matrix rows must be between ${MIN_SIZE} and ${MAX_SIZE}.`);
  }
  const rows = m.length;
  const cols = Array.isArray(m[0]) ? m[0].length : 0;
  if (cols < MIN_SIZE || cols > MAX_SIZE) {
    return fail('invalidSize', `Matrix columns must be between ${MIN_SIZE} and ${MAX_SIZE}.`);
  }
  const data: Matrix = [];
  for (let r = 0; r < rows; r++) {
    const row = m[r];
    if (!Array.isArray(row) || row.length !== cols) {
      return fail('invalidSize', 'All matrix rows must have the same number of columns.');
    }
    const cleanRow: number[] = [];
    for (let c = 0; c < cols; c++) {
      const cell = row[c];
      if (typeof cell !== 'number' || !Number.isFinite(cell) || Math.abs(cell) > MAX_ABS_VALUE) {
        return fail('invalidCell', `Invalid cell value at row ${r + 1}, column ${c + 1}.`);
      }
      cleanRow.push(cleanNumber(cell));
    }
    data.push(cleanRow);
  }
  return { ok: true, value: { rows, cols, data } };
}

export function parseMatrixGrid(grid: string[][]): MatrixResult<Matrix> {
  if (!Array.isArray(grid) || grid.length < MIN_SIZE || grid.length > MAX_SIZE) {
    return fail('invalidSize', `Matrix rows must be between ${MIN_SIZE} and ${MAX_SIZE}.`);
  }
  const cols = Array.isArray(grid[0]) ? grid[0].length : 0;
  if (cols < MIN_SIZE || cols > MAX_SIZE) {
    return fail('invalidSize', `Matrix columns must be between ${MIN_SIZE} and ${MAX_SIZE}.`);
  }
  const result: Matrix = [];
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    if (!Array.isArray(row) || row.length !== cols) {
      return fail('invalidSize', 'All matrix rows must have the same number of columns.');
    }
    const parsedRow: number[] = [];
    for (let c = 0; c < cols; c++) {
      const cellRes = parseCellValue(row[c]);
      if (!cellRes.ok) return fail(cellRes.code, cellRes.error);
      parsedRow.push(cellRes.value);
    }
    result.push(parsedRow);
  }
  return { ok: true, value: result };
}

function matrixMaxAbs(m: Matrix): number {
  let maxVal = 0;
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[r].length; c++) {
      const abs = Math.abs(m[r][c]);
      if (abs > maxVal) maxVal = abs;
    }
  }
  return maxVal;
}

function pivotTolerance(m: Matrix): number {
  const scale = matrixMaxAbs(m);
  if (scale === 0) return EPSILON;
  return Math.max(EPSILON, scale * 1e-12);
}

export function determinant(m: Matrix): MatrixResult<number> {
  const v = validateMatrix(m);
  if (!v.ok) return v;
  const { rows, cols, data } = v.value;
  if (rows !== cols) {
    return fail('notSquare', `Determinant requires a square matrix, got ${rows}×${cols}.`);
  }
  if (rows === 1) {
    return { ok: true, value: cleanNumber(data[0][0]) };
  }

  const a = cloneMatrix(data);
  const tol = pivotTolerance(a);
  let sign = 1;
  let det = 1;

  for (let k = 0; k < rows; k++) {
    let pivotRow = k;
    let maxAbs = Math.abs(a[k][k]);
    for (let r = k + 1; r < rows; r++) {
      const abs = Math.abs(a[r][k]);
      if (abs > maxAbs) {
        maxAbs = abs;
        pivotRow = r;
      }
    }

    if (maxAbs <= tol) {
      return { ok: true, value: 0 };
    }

    if (pivotRow !== k) {
      const tmp = a[k];
      a[k] = a[pivotRow];
      a[pivotRow] = tmp;
      sign = -sign;
    }

    const pivot = a[k][k];
    det *= pivot;
    if (!Number.isFinite(det)) {
      return fail('nonFiniteResult', 'Determinant overflowed floating-point range.');
    }

    for (let r = k + 1; r < rows; r++) {
      const factor = a[r][k] / pivot;
      a[r][k] = 0;
      for (let c = k + 1; c < cols; c++) {
        a[r][c] -= factor * a[k][c];
      }
    }
  }

  // A determinant within round-off of zero, relative to the row sizes, means the matrix is singular.
  const scale = data.reduce((product, row) => product * Math.max(...row.map(Math.abs)), 1);
  if (Math.abs(det) <= rows * Number.EPSILON * scale) {
    return { ok: true, value: 0 };
  }
  const result = snapInteger(sign * det);
  if (!Number.isFinite(result)) {
    return fail('nonFiniteResult', 'Determinant overflowed floating-point range.');
  }
  return { ok: true, value: result };
}

export function inverse(m: Matrix): MatrixResult<Matrix> {
  const v = validateMatrix(m);
  if (!v.ok) return v;
  const { rows, cols, data } = v.value;
  if (rows !== cols) {
    return fail('notSquare', `Inverse requires a square matrix, got ${rows}×${cols}.`);
  }

  // The same test as the singular badge, so the two never disagree.
  const det = determinant(data);
  if (det.ok && det.value === 0) {
    return fail('singular', 'Matrix is singular (determinant is 0) and has no inverse.');
  }

  const n = rows;
  const tol = pivotTolerance(data);
  const aug: Matrix = data.map((row, r) => [
    ...row,
    ...Array.from({ length: n }, (_, c) => (r === c ? 1 : 0)),
  ]);

  for (let k = 0; k < n; k++) {
    let pivotRow = k;
    let maxAbs = Math.abs(aug[k][k]);
    for (let r = k + 1; r < n; r++) {
      const abs = Math.abs(aug[r][k]);
      if (abs > maxAbs) {
        maxAbs = abs;
        pivotRow = r;
      }
    }

    if (maxAbs <= tol) {
      return fail('singular', 'Matrix is singular (determinant is 0) and has no inverse.');
    }

    if (pivotRow !== k) {
      const tmp = aug[k];
      aug[k] = aug[pivotRow];
      aug[pivotRow] = tmp;
    }

    const pivot = aug[k][k];
    for (let c = 0; c < 2 * n; c++) {
      aug[k][c] /= pivot;
    }

    for (let r = 0; r < n; r++) {
      if (r === k) continue;
      const factor = aug[r][k];
      if (factor === 0) continue;
      aug[r][k] = 0;
      for (let c = k + 1; c < 2 * n; c++) {
        aug[r][c] -= factor * aug[k][c];
      }
    }
  }

  const inv: Matrix = [];
  for (let r = 0; r < n; r++) {
    const outRow: number[] = [];
    for (let c = n; c < 2 * n; c++) {
      const val = cleanNumber(aug[r][c]);
      if (!Number.isFinite(val)) {
        return fail('nonFiniteResult', 'Inverse calculation produced a non-finite value.');
      }
      outRow.push(val);
    }
    inv.push(outRow);
  }
  return { ok: true, value: inv };
}

export function transpose(m: Matrix): MatrixResult<Matrix> {
  const v = validateMatrix(m);
  if (!v.ok) return v;
  const { rows, cols, data } = v.value;
  const out: Matrix = Array.from({ length: cols }, (_, c) =>
    Array.from({ length: rows }, (_, r) => cleanNumber(data[r][c])),
  );
  return { ok: true, value: out };
}

export function trace(m: Matrix): MatrixResult<number> {
  const v = validateMatrix(m);
  if (!v.ok) return v;
  const { rows, cols, data } = v.value;
  if (rows !== cols) {
    return fail('notSquare', `Trace requires a square matrix, got ${rows}×${cols}.`);
  }
  let sum = 0;
  for (let i = 0; i < rows; i++) {
    sum += data[i][i];
  }
  const result = cleanNumber(sum);
  if (!Number.isFinite(result)) {
    return fail('nonFiniteResult', 'Trace overflowed floating-point range.');
  }
  return { ok: true, value: result };
}

export function rref(m: Matrix): MatrixResult<RrefValue> {
  const v = validateMatrix(m);
  if (!v.ok) return v;
  const { rows, cols, data } = v.value;
  const a = cloneMatrix(data);
  const tol = pivotTolerance(a);
  const pivotCols: number[] = [];
  let pivotRow = 0;
  // Uses the determinant's zero test, so rank and RREF agree with the singular badge.
  const det = rows === cols ? determinant(data) : null;
  const singular = det !== null && det.ok && det.value === 0;

  for (let col = 0; col < cols && pivotRow < rows; col++) {
    let bestRow = pivotRow;
    let maxAbs = Math.abs(a[pivotRow][col]);
    for (let r = pivotRow + 1; r < rows; r++) {
      const abs = Math.abs(a[r][col]);
      if (abs > maxAbs) {
        maxAbs = abs;
        bestRow = r;
      }
    }

    // In a singular matrix, a pivot that would complete full rank is round-off.
    if (maxAbs <= tol || (singular && pivotRow === rows - 1)) {
      for (let r = pivotRow; r < rows; r++) {
        a[r][col] = 0;
      }
      continue;
    }

    if (bestRow !== pivotRow) {
      const tmp = a[pivotRow];
      a[pivotRow] = a[bestRow];
      a[bestRow] = tmp;
    }

    const pivot = a[pivotRow][col];
    a[pivotRow][col] = 1;
    for (let c = col + 1; c < cols; c++) {
      a[pivotRow][c] /= pivot;
    }

    for (let r = 0; r < rows; r++) {
      if (r === pivotRow) continue;
      const factor = a[r][col];
      if (factor === 0) continue;
      a[r][col] = 0;
      for (let c = col + 1; c < cols; c++) {
        a[r][c] -= factor * a[pivotRow][c];
      }
    }

    pivotCols.push(col);
    pivotRow++;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const val = cleanNumber(a[r][c]);
      if (!Number.isFinite(val)) {
        return fail('nonFiniteResult', 'RREF calculation produced a non-finite value.');
      }
      a[r][c] = val;
    }
  }

  return { ok: true, value: { matrix: a, rank: pivotCols.length, pivotCols } };
}

export function rank(m: Matrix): MatrixResult<number> {
  const res = rref(m);
  if (!res.ok) return res;
  return { ok: true, value: res.value.rank };
}

export function scalarMultiply(m: Matrix, scalar: number): MatrixResult<Matrix> {
  const v = validateMatrix(m);
  if (!v.ok) return v;
  if (typeof scalar !== 'number' || !Number.isFinite(scalar) || Math.abs(scalar) > MAX_ABS_VALUE) {
    return fail('invalidScalar', `Scalar must be between -${MAX_ABS_VALUE} and ${MAX_ABS_VALUE}.`);
  }
  const out: Matrix = [];
  for (let r = 0; r < v.value.rows; r++) {
    const row: number[] = [];
    for (let c = 0; c < v.value.cols; c++) {
      const val = cleanNumber(v.value.data[r][c] * scalar);
      if (!Number.isFinite(val)) {
        return fail('nonFiniteResult', 'Scalar multiplication overflowed floating-point range.');
      }
      row.push(val);
    }
    out.push(row);
  }
  return { ok: true, value: out };
}

export function addMatrices(a: Matrix, b: Matrix): MatrixResult<Matrix> {
  const va = validateMatrix(a);
  if (!va.ok) return va;
  const vb = validateMatrix(b);
  if (!vb.ok) return vb;
  if (va.value.rows !== vb.value.rows || va.value.cols !== vb.value.cols) {
    return fail(
      'dimensionMismatchAdd',
      `Cannot add ${va.value.rows}×${va.value.cols} and ${vb.value.rows}×${vb.value.cols} matrices.`,
    );
  }
  const out: Matrix = [];
  for (let r = 0; r < va.value.rows; r++) {
    const row: number[] = [];
    for (let c = 0; c < va.value.cols; c++) {
      const val = cleanNumber(va.value.data[r][c] + vb.value.data[r][c]);
      if (!Number.isFinite(val)) {
        return fail('nonFiniteResult', 'Matrix addition overflowed floating-point range.');
      }
      row.push(val);
    }
    out.push(row);
  }
  return { ok: true, value: out };
}

export function subtractMatrices(a: Matrix, b: Matrix): MatrixResult<Matrix> {
  const va = validateMatrix(a);
  if (!va.ok) return va;
  const vb = validateMatrix(b);
  if (!vb.ok) return vb;
  if (va.value.rows !== vb.value.rows || va.value.cols !== vb.value.cols) {
    return fail(
      'dimensionMismatchSub',
      `Cannot subtract ${vb.value.rows}×${vb.value.cols} from ${va.value.rows}×${va.value.cols} matrix.`,
    );
  }
  const out: Matrix = [];
  for (let r = 0; r < va.value.rows; r++) {
    const row: number[] = [];
    for (let c = 0; c < va.value.cols; c++) {
      const val = cleanNumber(va.value.data[r][c] - vb.value.data[r][c]);
      if (!Number.isFinite(val)) {
        return fail('nonFiniteResult', 'Matrix subtraction overflowed floating-point range.');
      }
      row.push(val);
    }
    out.push(row);
  }
  return { ok: true, value: out };
}

export function multiplyMatrices(a: Matrix, b: Matrix): MatrixResult<Matrix> {
  const va = validateMatrix(a);
  if (!va.ok) return va;
  const vb = validateMatrix(b);
  if (!vb.ok) return vb;
  if (va.value.cols !== vb.value.rows) {
    return fail(
      'dimensionMismatchMul',
      `Cannot multiply ${va.value.rows}×${va.value.cols} by ${vb.value.rows}×${vb.value.cols}: inner dimensions must match.`,
    );
  }
  const rows = va.value.rows;
  const inner = va.value.cols;
  const cols = vb.value.cols;
  const out: Matrix = [];
  for (let r = 0; r < rows; r++) {
    const row: number[] = [];
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      for (let k = 0; k < inner; k++) {
        sum += va.value.data[r][k] * vb.value.data[k][c];
      }
      const val = cleanNumber(sum);
      if (!Number.isFinite(val)) {
        return fail('nonFiniteResult', 'Matrix multiplication overflowed floating-point range.');
      }
      row.push(val);
    }
    out.push(row);
  }
  return { ok: true, value: out };
}

export function formatNumber(value: number, maxDecimals = 6): string {
  // Matrix results arrive already cleaned; a tiny determinant must not print as 0.
  const cleaned = snapInteger(value);
  if (!Number.isFinite(cleaned)) return String(cleaned);
  if (cleaned === 0) return '0';
  const abs = Math.abs(cleaned);
  if (abs >= 1e10 || (abs > 0 && abs < 1e-6)) {
    return cleaned
      .toExponential(Math.max(0, Math.min(maxDecimals, 6)))
      .replace(/\.?0+e/, 'e');
  }
  const fixed = cleaned.toFixed(maxDecimals);
  return fixed.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '').replace(/^-0$/, '0');
}

export function formatMatrixText(m: Matrix, maxDecimals = 6): string {
  const formatted = m.map((row) => row.map((v) => formatNumber(v, maxDecimals)));
  const cols = formatted[0]?.length ?? 0;
  const colWidths = Array.from({ length: cols }, (_, c) =>
    formatted.reduce((max, row) => Math.max(max, row[c].length), 0),
  );
  return formatted
    .map((row) => '[ ' + row.map((cell, c) => cell.padStart(colWidths[c], ' ')).join('  ') + ' ]')
    .join('\n');
}

export function formatMatrixCsv(m: Matrix, maxDecimals = 6): string {
  return m
    .map((row) => row.map((v) => formatNumber(v, maxDecimals)).join(','))
    .join('\n');
}
