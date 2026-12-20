import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compute2DPlot,
  computeMatrixHeatmap,
  formatRationalDecimal,
  formatRationalFraction,
  isTerminatingDecimal,
  parseRational,
  ratEq,
  ratIsZero,
  solveLinearSystem,
} from '../src/apps/linear-equations-solver/solver.ts';

test('parseRational handles integers, decimals, scientific notation, and fractions', () => {
  const intRes = parseRational('-42');
  if (!intRes.ok) assert.fail(intRes.error);
  assert.equal(formatRationalFraction(intRes.value), '-42');

  const fracRes = parseRational(' 6 / -8 ');
  if (!fracRes.ok) assert.fail(fracRes.error);
  assert.equal(formatRationalFraction(fracRes.value), '-3/4');

  const decRes = parseRational('0.125');
  if (!decRes.ok) assert.fail(decRes.error);
  assert.equal(formatRationalFraction(decRes.value), '1/8');

  const sciRes = parseRational('1.5e-2');
  if (!sciRes.ok) assert.fail(sciRes.error);
  assert.equal(formatRationalFraction(sciRes.value), '3/200');

  const unicodeMinus = parseRational('−3/4');
  if (!unicodeMinus.ok) assert.fail(unicodeMinus.error);
  assert.equal(formatRationalFraction(unicodeMinus.value), '-3/4');

  const nestedFrac = parseRational('1.5/3');
  if (!nestedFrac.ok) assert.fail(nestedFrac.error);
  assert.equal(formatRationalFraction(nestedFrac.value), '1/2');
});

test('parseRational rejects empty, invalid, zero denominator, and out-of-bounds inputs', () => {
  const emptyRes = parseRational('   ');
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) assert.equal(emptyRes.error, 'empty');

  const badRes = parseRational('1/2/3');
  assert.equal(badRes.ok, false);
  if (!badRes.ok) assert.equal(badRes.error, 'invalid');

  const alphaRes = parseRational('abc');
  assert.equal(alphaRes.ok, false);
  if (!alphaRes.ok) assert.equal(alphaRes.error, 'invalid');

  const zeroDen = parseRational('5/0');
  assert.equal(zeroDen.ok, false);
  if (!zeroDen.ok) assert.equal(zeroDen.error, 'zero-denominator');

  const tooBig = parseRational('1000000001');
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) assert.equal(tooBig.error, 'out-of-bounds');
});

test('exact worked example 2x + 3y = 5, x - 2y = 1 matches exact fractions and residuals', () => {
  const res = solveLinearSystem(
    2,
    [
      ['2', '3'],
      ['1', '-2'],
    ],
    ['5', '1'],
  );
  if (!res.ok) assert.fail(`Unexpected error: ${JSON.stringify(res.error)}`);
  const sol = res.data;

  assert.equal(sol.classification, 'unique');
  assert.equal(sol.geometricKind, 'intersecting-lines');
  assert.equal(sol.rank, 2);
  assert.equal(sol.nullity, 0);
  assert.equal(formatRationalFraction(sol.detA), '-7');
  assert.ok(sol.solution);
  assert.equal(sol.solution[0].fractionText, '13/7');
  assert.equal(sol.solution[0].decimalText, '1.857143');
  assert.equal(sol.solution[0].isExactDecimal, false);
  assert.equal(sol.solution[1].fractionText, '3/7');
  assert.equal(sol.solution[1].decimalText, '0.428571');
  assert.equal(sol.solution[1].isExactDecimal, false);

  // Cramer matches Gaussian exactly
  assert.equal(sol.cramer.canSolveUnique, true);
  assert.equal(formatRationalFraction(sol.cramer.variables[0].detAi.det), '-13');
  assert.equal(formatRationalFraction(sol.cramer.variables[1].detAi.det), '-3');
  assert.ok(sol.cramer.variables[0].value);
  assert.ok(sol.cramer.variables[1].value);
  assert.equal(ratEq(sol.cramer.variables[0].value, sol.solution[0].exact), true);
  assert.equal(ratEq(sol.cramer.variables[1].value, sol.solution[1].exact), true);

  // Residuals are exact 0
  assert.equal(sol.verification.length, 2);
  for (const row of sol.verification) {
    assert.equal(row.satisfied, true);
    assert.equal(ratIsZero(row.residual), true);
  }
});

test('2x2 fraction inputs solve accurately with exact decimals', () => {
  const res = solveLinearSystem(
    2,
    [
      ['1/2', '1/3'],
      ['1', '-1/2'],
    ],
    ['1', '1/2'],
  );
  if (!res.ok) assert.fail(`Unexpected error: ${JSON.stringify(res.error)}`);
  const sol = res.data;

  assert.equal(sol.classification, 'unique');
  assert.ok(sol.solution);
  assert.equal(sol.solution[0].fractionText, '8/7');
  assert.equal(sol.solution[1].fractionText, '9/7');
  for (const row of sol.verification) {
    assert.equal(row.satisfied, true);
  }

  assert.equal(isTerminatingDecimal({ num: BigInt(3), den: BigInt(8) }), true);
  assert.equal(formatRationalDecimal({ num: BigInt(3), den: BigInt(8) }), '0.375');
});

test('2x2 parallel (inconsistent) and coincident (infinite) systems classify properly', () => {
  const parallel = solveLinearSystem(
    2,
    [
      ['2', '-1'],
      ['4', '-2'],
    ],
    ['3', '10'],
  );
  if (!parallel.ok) assert.fail(`Unexpected error: ${JSON.stringify(parallel.error)}`);
  assert.equal(parallel.data.classification, 'none');
  assert.equal(parallel.data.geometricKind, 'parallel-lines');
  assert.equal(parallel.data.rank, 1);
  assert.equal(parallel.data.nullity, 1);
  assert.equal(formatRationalFraction(parallel.data.detA), '0');
  assert.equal(parallel.data.cramer.canSolveUnique, false);
  assert.equal(parallel.data.contradictionRow, 2);
  assert.ok(parallel.data.contradictionRhs);
  assert.equal(formatRationalFraction(parallel.data.contradictionRhs), '4');
  assert.equal(parallel.data.verification.length, 0);

  const coincident = solveLinearSystem(
    2,
    [
      ['1', '2'],
      ['2', '4'],
    ],
    ['4', '8'],
  );
  if (!coincident.ok) assert.fail(`Unexpected error: ${JSON.stringify(coincident.error)}`);
  assert.equal(coincident.data.classification, 'infinite');
  assert.equal(coincident.data.geometricKind, 'coincident-lines');
  assert.equal(coincident.data.rank, 1);
  assert.deepEqual(coincident.data.freeParams, ['t']);
  assert.ok(coincident.data.parametric);
  assert.equal(coincident.data.parametric[0].expression, '4 - 2t');
  assert.equal(coincident.data.parametric[1].expression, 't');
  for (const row of coincident.data.verification) {
    assert.equal(row.satisfied, true);
  }
});

test('2x2 degenerate all-zero and contradictory zero systems', () => {
  const allZero = solveLinearSystem(
    2,
    [
      ['0', '0'],
      ['0', '0'],
    ],
    ['0', '0'],
  );
  if (!allZero.ok) assert.fail(`Unexpected error: ${JSON.stringify(allZero.error)}`);
  assert.equal(allZero.data.classification, 'infinite');
  assert.equal(allZero.data.geometricKind, 'all-plane');
  assert.equal(allZero.data.rank, 0);

  const zeroContra = solveLinearSystem(
    2,
    [
      ['0', '0'],
      ['0', '0'],
    ],
    ['5', '0'],
  );
  if (!zeroContra.ok) assert.fail(`Unexpected error: ${JSON.stringify(zeroContra.error)}`);
  assert.equal(zeroContra.data.classification, 'none');
  assert.equal(zeroContra.data.geometricKind, 'contradictory-equation');
  assert.equal(zeroContra.data.rank, 0);
});

test('3x3 unique integer, fractional circuit, and zero-pivot row swap systems', () => {
  const unique3 = solveLinearSystem(
    3,
    [
      ['2', '1', '-1'],
      ['-3', '-1', '2'],
      ['-2', '1', '2'],
    ],
    ['8', '-11', '-3'],
  );
  if (!unique3.ok) assert.fail(`Unexpected error: ${JSON.stringify(unique3.error)}`);
  assert.equal(unique3.data.classification, 'unique');
  assert.equal(unique3.data.geometricKind, 'unique-point-3d');
  assert.equal(formatRationalFraction(unique3.data.detA), '-1');
  assert.ok(unique3.data.solution);
  assert.equal(unique3.data.solution[0].fractionText, '2');
  assert.equal(unique3.data.solution[1].fractionText, '3');
  assert.equal(unique3.data.solution[2].fractionText, '-1');
  for (let i = 0; i < 3; i++) {
    const cv: typeof unique3.data.solution[number]['exact'] | null =
      unique3.data.cramer.variables[i].value;
    assert.ok(cv);
    assert.equal(ratEq(cv, unique3.data.solution[i].exact), true);
  }
  assert.equal(unique3.data.verification.every((r) => r.satisfied), true);

  // Circuit fractional currents
  const circuit = solveLinearSystem(
    3,
    [
      ['1', '-1', '-1'],
      ['2', '4', '0'],
      ['0', '4', '-6'],
    ],
    ['0', '12', '0'],
  );
  if (!circuit.ok) assert.fail(`Unexpected error: ${JSON.stringify(circuit.error)}`);
  assert.equal(circuit.data.classification, 'unique');
  assert.ok(circuit.data.solution);
  assert.equal(circuit.data.solution[0].fractionText, '30/11');
  assert.equal(circuit.data.solution[1].fractionText, '18/11');
  assert.equal(circuit.data.solution[2].fractionText, '12/11');
  assert.equal(circuit.data.verification.every((r) => r.satisfied), true);

  // Zero first pivot forces row swap
  const swapped = solveLinearSystem(
    3,
    [
      ['0', '2', '1'],
      ['1', '1', '1'],
      ['2', '0', '3'],
    ],
    ['4', '6', '11'],
  );
  if (!swapped.ok) assert.fail(`Unexpected error: ${JSON.stringify(swapped.error)}`);
  assert.equal(swapped.data.classification, 'unique');
  assert.equal(swapped.data.gaussianSteps.some((s) => s.kind === 'swap'), true);
  assert.equal(swapped.data.verification.every((r) => r.satisfied), true);
});

test('3x3 infinite (line & plane) and inconsistent systems', () => {
  const line3 = solveLinearSystem(
    3,
    [
      ['1', '1', '1'],
      ['2', '-1', '1'],
      ['3', '0', '2'],
    ],
    ['6', '3', '9'],
  );
  if (!line3.ok) assert.fail(`Unexpected error: ${JSON.stringify(line3.error)}`);
  assert.equal(line3.data.classification, 'infinite');
  assert.equal(line3.data.geometricKind, 'line-in-3d');
  assert.equal(line3.data.rank, 2);
  assert.equal(line3.data.nullity, 1);
  assert.deepEqual(line3.data.freeParams, ['t']);
  assert.equal(line3.data.verification.every((r) => r.satisfied), true);

  const plane3 = solveLinearSystem(
    3,
    [
      ['1', '2', '-1'],
      ['2', '4', '-2'],
      ['-1', '-2', '1'],
    ],
    ['3', '6', '-3'],
  );
  if (!plane3.ok) assert.fail(`Unexpected error: ${JSON.stringify(plane3.error)}`);
  assert.equal(plane3.data.classification, 'infinite');
  assert.equal(plane3.data.geometricKind, 'plane-in-3d');
  assert.equal(plane3.data.rank, 1);
  assert.equal(plane3.data.nullity, 2);
  assert.deepEqual(plane3.data.freeParams, ['s', 't']);
  assert.equal(plane3.data.verification.every((r) => r.satisfied), true);

  const inconsistent3 = solveLinearSystem(
    3,
    [
      ['1', '1', '1'],
      ['2', '2', '2'],
      ['1', '-1', '1'],
    ],
    ['2', '5', '0'],
  );
  if (!inconsistent3.ok) assert.fail(`Unexpected error: ${JSON.stringify(inconsistent3.error)}`);
  assert.equal(inconsistent3.data.classification, 'none');
  assert.equal(inconsistent3.data.geometricKind, 'inconsistent-planes');
  assert.equal(inconsistent3.data.verification.length, 0);
});

test('ill-conditioned system maintains exact zero residual without float drift', () => {
  const res = solveLinearSystem(
    2,
    [
      ['1', '1'],
      ['1', '1.000001'],
    ],
    ['2', '2.000001'],
  );
  if (!res.ok) assert.fail(`Unexpected error: ${JSON.stringify(res.error)}`);
  assert.equal(res.data.classification, 'unique');
  assert.ok(res.data.solution);
  assert.equal(res.data.solution[0].fractionText, '1');
  assert.equal(res.data.solution[1].fractionText, '1');
  assert.equal(formatRationalFraction(res.data.detA), '1/1000000');
  for (const row of res.data.verification) {
    assert.equal(ratIsZero(row.residual), true);
  }
});

test('solveLinearSystem reports exact row and col on invalid input', () => {
  const res = solveLinearSystem(
    2,
    [
      ['1', '2'],
      ['3', '1/0'],
    ],
    ['5', '6'],
  );
  assert.equal(res.ok, false);
  if (!res.ok && res.error.kind === 'parse') {
    assert.equal(res.error.error, 'zero-denominator');
    assert.equal(res.error.row, 1);
    assert.equal(res.error.col, 1);
  }

  const rhsErr = solveLinearSystem(
    2,
    [
      ['1', '2'],
      ['3', '4'],
    ],
    ['5', ''],
  );
  assert.equal(rhsErr.ok, false);
  if (!rhsErr.ok && rhsErr.error.kind === 'parse') {
    assert.equal(rhsErr.error.error, 'empty');
    assert.equal(rhsErr.error.row, 1);
    assert.equal(rhsErr.error.col, 2);
  }
});

test('compute2DPlot handles unique, vertical/horizontal, and returns null for 3x3', () => {
  const res2 = solveLinearSystem(
    2,
    [
      ['1', '0'],
      ['0', '1'],
    ],
    ['3', '-2'],
  );
  if (!res2.ok) assert.fail(`Unexpected error: ${JSON.stringify(res2.error)}`);
  const plot = compute2DPlot(res2.data, 440, 300);
  assert.ok(plot);
  assert.equal(plot.lines[0].valid, true);
  assert.equal(plot.lines[1].valid, true);
  assert.ok(plot.intersection);
  assert.equal(plot.intersection.label, '(3, -2)');

  const res3 = solveLinearSystem(
    3,
    [
      ['1', '0', '0'],
      ['0', '1', '0'],
      ['0', '0', '1'],
    ],
    ['1', '2', '3'],
  );
  if (!res3.ok) assert.fail(`Unexpected error: ${JSON.stringify(res3.error)}`);
  assert.equal(compute2DPlot(res3.data), null);
});

test('computeMatrixHeatmap normalizes cell signs and intensities', () => {
  const res = solveLinearSystem(
    3,
    [
      ['2', '-4', '0'],
      ['1', '0', '2'],
      ['0', '-1', '1'],
    ],
    ['1', '2', '3'],
  );
  if (!res.ok) assert.fail(`Unexpected error: ${JSON.stringify(res.error)}`);
  const heatmap = computeMatrixHeatmap(res.data.coefficients);
  assert.equal(heatmap.length, 3);
  assert.equal(heatmap[0][1].sign, 'negative');
  assert.equal(heatmap[0][1].intensity, 1);
  assert.equal(heatmap[0][0].sign, 'positive');
  assert.equal(heatmap[0][0].intensity, 0.5);
  assert.equal(heatmap[0][2].sign, 'zero');
  assert.equal(heatmap[0][2].intensity, 0);
});
