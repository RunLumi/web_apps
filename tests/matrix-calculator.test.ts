import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_MATRIX_A,
  DEFAULT_MATRIX_B,
  MATRIX_PRESETS,
  addMatrices,
  cleanNumber,
  determinant,
  formatMatrixCsv,
  formatMatrixText,
  formatNumber,
  inverse,
  matrixToGrid,
  multiplyMatrices,
  parseCellValue,
  parseMatrixGrid,
  parseScalarValue,
  rank,
  resizeGrid,
  resizeMatrix,
  rref,
  scalarMultiply,
  subtractMatrices,
  trace,
  transpose,
  validateMatrix,
  type Matrix,
} from '../src/apps/matrix-calculator/matrix.ts';

function assertMatricesEqual(actual: Matrix, expected: Matrix, eps = 1e-9) {
  assert.equal(actual.length, expected.length, 'Row counts must match');
  for (let r = 0; r < expected.length; r++) {
    assert.equal(actual[r].length, expected[r].length, `Column counts must match on row ${r}`);
    for (let c = 0; c < expected[r].length; c++) {
      assert.ok(
        Math.abs(actual[r][c] - expected[r][c]) <= eps,
        `Cell (${r},${c}): expected ${expected[r][c]}, got ${actual[r][c]}`,
      );
    }
  }
}

test('default 3x3 matrix worked example: det = -1, trace = 5, rank = 3, exact integer inverse', () => {
  const detRes = determinant(DEFAULT_MATRIX_A);
  if (!detRes.ok) assert.fail(detRes.error);
  assert.equal(detRes.value, -1);

  const traceRes = trace(DEFAULT_MATRIX_A);
  if (!traceRes.ok) assert.fail(traceRes.error);
  assert.equal(traceRes.value, 5);

  const rankRes = rank(DEFAULT_MATRIX_A);
  if (!rankRes.ok) assert.fail(rankRes.error);
  assert.equal(rankRes.value, 3);

  const invRes = inverse(DEFAULT_MATRIX_A);
  if (!invRes.ok) assert.fail(invRes.error);
  const expectedInv: Matrix = [
    [0, 0, 1],
    [-2, 1, 3],
    [3, -1, -5],
  ];
  assertMatricesEqual(invRes.value, expectedInv, 0);

  const prodRes = multiplyMatrices(DEFAULT_MATRIX_A, invRes.value);
  if (!prodRes.ok) assert.fail(prodRes.error);
  assertMatricesEqual(
    prodRes.value,
    [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    0,
  );
});

test('singular 3x3 preset has det = 0, rank = 2, and inverse fails cleanly', () => {
  const singular = MATRIX_PRESETS.find((p) => p.id === 'singular3');
  assert.ok(singular);

  const detRes = determinant(singular.matrix);
  if (!detRes.ok) assert.fail(detRes.error);
  assert.equal(detRes.value, 0);

  const rankRes = rank(singular.matrix);
  if (!rankRes.ok) assert.fail(rankRes.error);
  assert.equal(rankRes.value, 2);

  const traceRes = trace(singular.matrix);
  if (!traceRes.ok) assert.fail(traceRes.error);
  assert.equal(traceRes.value, 15);

  const invRes = inverse(singular.matrix);
  assert.equal(invRes.ok, false);
  if (!invRes.ok) {
    assert.equal(invRes.code, 'singular');
  }
});

test('rotation 2D (90 deg) preset satisfies det = 1 and A^-1 = A^T', () => {
  const rot = MATRIX_PRESETS.find((p) => p.id === 'rotation2d');
  assert.ok(rot);

  const detRes = determinant(rot.matrix);
  if (!detRes.ok) assert.fail(detRes.error);
  assert.equal(detRes.value, 1);

  const invRes = inverse(rot.matrix);
  if (!invRes.ok) assert.fail(invRes.error);

  const tRes = transpose(rot.matrix);
  if (!tRes.ok) assert.fail(tRes.error);

  assertMatricesEqual(invRes.value, tRes.value, 0);
  assertMatricesEqual(invRes.value, [
    [0, 1],
    [-1, 0],
  ]);
});

test('1x1 matrix and zero matrix boundaries', () => {
  const det1 = determinant([[7]]);
  if (!det1.ok) assert.fail(det1.error);
  assert.equal(det1.value, 7);

  const inv1 = inverse([[4]]);
  if (!inv1.ok) assert.fail(inv1.error);
  assertMatricesEqual(inv1.value, [[0.25]]);

  const zero1 = inverse([[0]]);
  assert.equal(zero1.ok, false);
  if (!zero1.ok) assert.equal(zero1.code, 'singular');

  const zeroRank = rank([
    [0, 0, 0],
    [0, 0, 0],
  ]);
  if (!zeroRank.ok) assert.fail(zeroRank.error);
  assert.equal(zeroRank.value, 0);
});

test('5x5 invertible matrix satisfies A * A^-1 = I', () => {
  const m5: Matrix = [
    [2, 1, 0, 0, 0],
    [1, 3, 1, 0, 0],
    [0, 1, 2, 1, 0],
    [0, 0, 1, 4, 1],
    [0, 0, 0, 1, 2],
  ];
  const invRes = inverse(m5);
  if (!invRes.ok) assert.fail(invRes.error);

  const prodRes = multiplyMatrices(m5, invRes.value);
  if (!prodRes.ok) assert.fail(prodRes.error);

  const identity5: Matrix = [
    [1, 0, 0, 0, 0],
    [0, 1, 0, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 0, 1, 0],
    [0, 0, 0, 0, 1],
  ];
  assertMatricesEqual(prodRes.value, identity5, 1e-10);
});

test('transpose, rank, and RREF on rectangular matrices', () => {
  const rect: Matrix = [
    [1, 2, 3],
    [4, 5, 6],
  ];
  const tRes = transpose(rect);
  if (!tRes.ok) assert.fail(tRes.error);
  assertMatricesEqual(tRes.value, [
    [1, 4],
    [2, 5],
    [3, 6],
  ]);

  const rrefRes = rref(rect);
  if (!rrefRes.ok) assert.fail(rrefRes.error);
  assert.equal(rrefRes.value.rank, 2);
  assert.deepEqual(rrefRes.value.pivotCols, [0, 1]);
  assertMatricesEqual(rrefRes.value.matrix, [
    [1, 0, -1],
    [0, 1, 2],
  ]);

  const dep: Matrix = [
    [1, 2, -1, -4],
    [2, 3, -1, -11],
    [-2, 0, -3, 22],
  ];
  const depRref = rref(dep);
  if (!depRref.ok) assert.fail(depRref.error);
  assert.equal(depRref.value.rank, 3);
  assert.deepEqual(depRref.value.pivotCols, [0, 1, 2]);
  assertMatricesEqual(depRref.value.matrix, [
    [1, 0, 0, -8],
    [0, 1, 0, 1],
    [0, 0, 1, -2],
  ]);
});

test('scalar multiplication cleans -0 and validates bounds', () => {
  const res = scalarMultiply(
    [
      [0, -2],
      [3, 1.5],
    ],
    -3,
  );
  if (!res.ok) assert.fail(res.error);
  assert.ok(Object.is(res.value[0][0], 0));
  assertMatricesEqual(res.value, [
    [0, 6],
    [-9, -4.5],
  ]);

  const bad = scalarMultiply([[1]], Number.NaN);
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.code, 'invalidScalar');
});

test('A + B, A - B, and A * B including rectangular 2x3 * 3x2', () => {
  const addRes = addMatrices(DEFAULT_MATRIX_A, DEFAULT_MATRIX_B);
  if (!addRes.ok) assert.fail(addRes.error);
  assertMatricesEqual(addRes.value, [
    [3, 3, 1],
    [1, 4, 5],
    [3, 0, 1],
  ]);

  const subRes = subtractMatrices(DEFAULT_MATRIX_A, DEFAULT_MATRIX_B);
  if (!subRes.ok) assert.fail(subRes.error);
  assertMatricesEqual(subRes.value, [
    [1, -1, 1],
    [1, 2, -1],
    [-1, 0, -1],
  ]);

  const mulSquare = multiplyMatrices(DEFAULT_MATRIX_A, DEFAULT_MATRIX_B);
  if (!mulSquare.ok) assert.fail(mulSquare.error);
  assertMatricesEqual(mulSquare.value, [
    [4, 5, 4],
    [5, 5, 11],
    [1, 2, 0],
  ]);

  const a23: Matrix = [
    [1, 2, 3],
    [4, 5, 6],
  ];
  const b32: Matrix = [
    [7, 8],
    [9, 10],
    [11, 12],
  ];
  const mulRect = multiplyMatrices(a23, b32);
  if (!mulRect.ok) assert.fail(mulRect.error);
  assertMatricesEqual(mulRect.value, [
    [58, 64],
    [139, 154],
  ]);
});

test('dimension mismatch and non-square errors return proper discriminated codes', () => {
  const m23: Matrix = [
    [1, 2, 3],
    [4, 5, 6],
  ];
  const m22: Matrix = [
    [1, 0],
    [0, 1],
  ];

  const detErr = determinant(m23);
  assert.equal(detErr.ok, false);
  if (!detErr.ok) assert.equal(detErr.code, 'notSquare');

  const invErr = inverse(m23);
  assert.equal(invErr.ok, false);
  if (!invErr.ok) assert.equal(invErr.code, 'notSquare');

  const traceErr = trace(m23);
  assert.equal(traceErr.ok, false);
  if (!traceErr.ok) assert.equal(traceErr.code, 'notSquare');

  const addErr = addMatrices(m23, m22);
  assert.equal(addErr.ok, false);
  if (!addErr.ok) assert.equal(addErr.code, 'dimensionMismatchAdd');

  const subErr = subtractMatrices(m23, m22);
  assert.equal(subErr.ok, false);
  if (!subErr.ok) assert.equal(subErr.code, 'dimensionMismatchSub');

  const mulErr = multiplyMatrices(m23, m22);
  assert.equal(mulErr.ok, false);
  if (!mulErr.ok) assert.equal(mulErr.code, 'dimensionMismatchMul');
});

test('epsilon cleanup, parsing, bounds validation, resize, and formatting', () => {
  assert.ok(Object.is(cleanNumber(-0), 0));
  assert.ok(Object.is(cleanNumber(1e-12), 0));
  assert.ok(Object.is(cleanNumber(-1e-13), 0));
  assert.equal(cleanNumber(0.9999999999995), 1);

  const okCell = parseCellValue(' -3.5 ');
  if (!okCell.ok) assert.fail(okCell.error);
  assert.equal(okCell.value, -3.5);

  assert.equal(parseCellValue('').ok, false);
  assert.equal(parseCellValue('abc').ok, false);
  assert.equal(parseCellValue('0x10').ok, false);
  assert.equal(parseCellValue('1e10').ok, false);
  assert.equal(parseScalarValue('Infinity').ok, false);

  const badSize = validateMatrix([]);
  assert.equal(badSize.ok, false);
  if (!badSize.ok) assert.equal(badSize.code, 'invalidSize');

  const tooBig = validateMatrix(
    Array.from({ length: 6 }, () => Array.from({ length: 2 }, () => 1)),
  );
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) assert.equal(tooBig.code, 'invalidSize');

  const ragged = validateMatrix([[1, 2], [3]]);
  assert.equal(ragged.ok, false);
  if (!ragged.ok) assert.equal(ragged.code, 'invalidSize');

  const parsed = parseMatrixGrid([
    ['1', '2'],
    ['3', '4'],
  ]);
  if (!parsed.ok) assert.fail(parsed.error);
  assertMatricesEqual(parsed.value, [
    [1, 2],
    [3, 4],
  ]);

  assertMatricesEqual(resizeMatrix([[1, 2]], 2, 3), [
    [1, 2, 0],
    [0, 0, 0],
  ]);
  assert.deepEqual(resizeGrid([['5']], 2, 2), [
    ['5', '0'],
    ['0', '0'],
  ]);

  assert.equal(formatNumber(-0), '0');
  assert.equal(formatNumber(1.25), '1.25');
  assert.equal(formatNumber(1 / 3, 4), '0.3333');
  assert.equal(
    formatMatrixText([
      [1, -12],
      [3, 4],
    ]),
    '[ 1  -12 ]\n[ 3    4 ]',
  );
  assert.equal(
    formatMatrixCsv([
      [1, -2],
      [3, 4],
    ]),
    '1,-2\n3,4',
  );
});

test('a small but non-zero determinant is not reported as singular', () => {
  const small: Matrix = [
    [1e-4, 0, 0],
    [0, 1e-4, 0],
    [0, 0, 1e-4],
  ];
  const det = determinant(small);
  if (!det.ok) assert.fail(det.error);
  assert.ok(det.value !== 0 && Math.abs(det.value - 1e-12) < 1e-20);
  assert.equal(formatNumber(det.value), '1e-12');
  assert.equal(inverse(small).ok, true);

  const dependent = determinant([
    [0.1, 0.2],
    [0.3, 0.6],
  ]);
  if (!dependent.ok) assert.fail(dependent.error);
  assert.equal(dependent.value, 0);
});

test('cells and scalar accept a decimal comma but not an ambiguous grouped thousand', () => {
  for (const [raw, value] of [
    ['1,5', 1.5],
    ['-0,125', -0.125],
    [',5', 0.5],
  ] as const) {
    assert.deepEqual(parseCellValue(raw), { ok: true, value }, raw);
    assert.deepEqual(parseScalarValue(raw), { ok: true, value }, raw);
  }
  for (const raw of ['1,000', '-12,500', '1,2,3', '1.234,5']) {
    assert.equal(parseCellValue(raw).ok, false, raw);
    assert.equal(parseScalarValue(raw).ok, false, raw);
  }
});

test('singular matrices read as singular despite round-off, and are never inverted', () => {
  const singular: Matrix[] = [
    [
      [1, 2, 3],
      [4, 5, 6],
      [7, 8, 9],
    ],
    [
      [0.1, 0.2, 0.3],
      [0.4, 0.5, 0.6],
      [0.7, 0.8, 0.9],
    ],
    // One row is an integer combination of the others; elimination leaves a determinant near 291.
    [
      [-16457, -10602, -4058, -81186],
      [86827, -83919, 91530, 36193],
      [44182, -32531, 41476, 116551],
      [40819, -74128, 60416, -45407],
    ],
  ];
  for (const matrix of singular) {
    const det = determinant(matrix);
    if (!det.ok) assert.fail(det.error);
    assert.equal(det.value, 0);
    const inv = inverse(matrix);
    assert.equal(!inv.ok && inv.code, 'singular');
  }
});

test('rank and RREF agree with the singular badge when round-off leaves a residue pivot', () => {
  const residue: Matrix = [
    [-16457, -10602, -4058, -81186],
    [86827, -83919, 91530, 36193],
    [44182, -32531, 41476, 116551],
    [40819, -74128, 60416, -45407],
  ];
  const det = determinant(residue);
  if (!det.ok) assert.fail(det.error);
  assert.equal(det.value, 0);

  const rankRes = rank(residue);
  if (!rankRes.ok) assert.fail(rankRes.error);
  assert.equal(rankRes.value, 3);

  const reduced = rref(residue);
  if (!reduced.ok) assert.fail(reduced.error);
  assert.deepEqual(reduced.value.pivotCols, [0, 1, 2]);
  assert.deepEqual(reduced.value.matrix[3], [0, 0, 0, 0]);
});

test('integer matrices with a tiny determinant beside large entries are not singular', () => {
  const near: Matrix = [
    [100000001, 100000000],
    [100000000, 99999999],
  ];
  assert.deepEqual(determinant(near), { ok: true, value: -1 });
  assert.deepEqual(rank(near), { ok: true, value: 2 });
});

test('integer determinant and inverse carry no round-off', () => {
  const matrix: Matrix = [
    [1000000, 999999],
    [999999, 999998],
  ];
  assert.deepEqual(determinant(matrix), { ok: true, value: -1 });
  assert.deepEqual(inverse(matrix), {
    ok: true,
    value: [
      [-999998, 999999],
      [999999, -1000000],
    ],
  });
});

// Independent oracle: cofactor expansion, not the elimination the app uses.
function cofactorDet(m: bigint[][]): bigint {
  if (m.length === 1) return m[0][0];
  return m[0].reduce((sum, value, c) => {
    const minor = m.slice(1).map((row) => row.filter((_, j) => j !== c));
    return sum + (c % 2 === 0 ? value : -value) * cofactorDet(minor);
  }, 0n);
}

test('seeded integer matrices match an exact BigInt oracle', () => {
  let seed = 1;
  const random = (n: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  for (let t = 0; t < 400; t++) {
    const n = 2 + (t % 2);
    const first = Array.from({ length: n }, () => 1000000 + random(90000000));
    // Rows close to the first one give small determinants beside large entries.
    const matrix: Matrix = [first];
    for (let r = 1; r < n; r++) matrix.push(first.map((v) => v + random(7) - 3));
    const exact = matrix.map((row) => row.map((v) => BigInt(v)));
    const det = cofactorDet(exact);
    const label = JSON.stringify(matrix);
    assert.deepEqual(determinant(matrix), { ok: true, value: Number(det) }, label);
    const inv = inverse(matrix);
    assert.equal(inv.ok, det !== 0n, label);
    if (!inv.ok) continue;
    assert.deepEqual(rank(matrix), { ok: true, value: n }, label);
    // A times the adjugate is det times I, so each inverse entry times det must be an integer.
    inv.value.forEach((row, r) =>
      row.forEach((value, c) => {
        const minor = exact.filter((_, i) => i !== c).map((line) => line.filter((_, j) => j !== r));
        const cofactor = ((r + c) % 2 === 0 ? 1n : -1n) * cofactorDet(minor);
        const expected = Number(cofactor) / Number(det);
        assert.ok(Math.abs(value - expected) <= Math.max(1e-12, Math.abs(expected) * 1e-12), label);
      }),
    );
  }
});

test('integer RREF is exact and has as many non-zero rows as the rank', () => {
  const near = rref([
    [100000001, 100000000],
    [100000000, 99999999],
  ]);
  if (!near.ok) assert.fail(near.error);
  assert.deepEqual(near.value, {
    matrix: [
      [1, 0],
      [0, 1],
    ],
    rank: 2,
    pivotCols: [0, 1],
  });

  let seed = 1;
  const random = (n: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  for (let t = 0; t < 400; t++) {
    const rows = 2 + random(3);
    const cols = 2 + random(3);
    const first = Array.from({ length: cols }, () => 1000000 + random(90000000));
    const matrix: Matrix = [first];
    for (let r = 1; r < rows; r++) {
      // Every third matrix repeats a multiple of the first row, so some are rank deficient.
      matrix.push(
        r === 1 && t % 3 === 0 ? first.map((v) => 2 * v) : first.map((v) => v + random(7) - 3),
      );
    }
    const label = JSON.stringify(matrix);
    const reduced = rref(matrix);
    const rankRes = rank(matrix);
    if (!reduced.ok || !rankRes.ok) assert.fail(label);
    const nonZeroRows = reduced.value.matrix.filter((row) => row.some((v) => v !== 0)).length;
    assert.equal(nonZeroRows, rankRes.value, label);
    if (rows === cols) {
      const det = determinant(matrix);
      if (!det.ok) assert.fail(det.error);
      assert.equal(rankRes.value === rows, det.value !== 0, label);
    }
  }
});

test('a result reused as Matrix A keeps enough precision to invert back', () => {
  // Cut to 8 decimals, 1/3000 inverts back to 3000.030000.
  const third = inverse([[3000]]);
  if (!third.ok) assert.fail(third.error);
  const reused = parseMatrixGrid(matrixToGrid(third.value));
  if (!reused.ok) assert.fail(reused.error);
  const back = inverse(reused.value);
  if (!back.ok) assert.fail(back.error);
  assert.equal(formatNumber(back.value[0][0]), '3000');
});

test('grid text stays short for round-off and parses at the value bounds', () => {
  assert.deepEqual(matrixToGrid([[0.1 + 0.2, -0, 1e-7, -1e9]]), [['0.3', '0', '1e-7', '-1000000000']]);
  const parsed = parseMatrixGrid(matrixToGrid([[1e-7, -1e9]]));
  assert.deepEqual(parsed, { ok: true, value: [[1e-7, -1e9]] });
});

test('a reused result outside the input bounds is rejected, not rounded into range', () => {
  const parsed = parseMatrixGrid(matrixToGrid([[1e9 + 1]]));
  assert.equal(!parsed.ok && parsed.code, 'invalidCell');
});
