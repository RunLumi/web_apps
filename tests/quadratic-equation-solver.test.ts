import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeParabolaPlot,
  DEFAULT_COEFFICIENTS,
  evaluateFunction,
  formatComplex,
  formatEquation,
  formatNumberPlain,
  formatVertexForm,
  MAX_COEFFICIENT,
  MIN_NONZERO_COEFFICIENT,
  parseCoefficient,
  solveQuadratic,
} from '../src/apps/quadratic-equation-solver/quadratic.ts';

const APPROX = (actual: number, expected: number, tol = 1e-9, msg?: string) => {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    msg ?? `Expected ${actual} to be within ${tol} of ${expected}`,
  );
};

test('worked example default: x² - 5x + 6 = 0', () => {
  const res = solveQuadratic(
    DEFAULT_COEFFICIENTS.a,
    DEFAULT_COEFFICIENTS.b,
    DEFAULT_COEFFICIENTS.c,
  );
  if (!res.ok) assert.fail(res.error);
  const s = res.data;

  assert.equal(s.kind, 'two-real');
  assert.equal(s.equation, 'x² - 5x + 6 = 0');
  assert.equal(s.discriminant, 1);
  assert.deepEqual(s.realRoots, [3, 2]);
  assert.equal(s.root1Text, '3');
  assert.equal(s.root2Text, '2');
  assert.deepEqual(s.vertex, { h: 2.5, k: -0.25 });
  assert.equal(s.vertexForm, '(x - 2.5)² - 0.25');
  assert.equal(s.factoredForm, '(x - 3)(x - 2) = 0');
  assert.equal(s.axisOfSymmetry, 2.5);
  assert.equal(s.yIntercept, 6);
  assert.equal(s.concavity, 'up');
  assert.equal(s.vietaSum, 5);
  assert.equal(s.vietaProduct, 6);
  assert.ok(s.quadraticSteps);
  assert.equal(s.quadraticSteps.result, 'x₁ = 3, x₂ = 2');
  assert.ok(s.completingSquareSteps);
  assert.equal(s.completingSquareSteps.factoredSquare, '(x - 2.5)² = 0.25');
  assert.equal(s.completingSquareSteps.takeRoot, 'x - 2.5 = ±0.5');
});

test('double root preset: x² - 6x + 9 = 0', () => {
  const res = solveQuadratic(1, -6, 9);
  if (!res.ok) assert.fail(res.error);
  const s = res.data;

  assert.equal(s.kind, 'double-real');
  assert.equal(s.discriminant, 0);
  assert.deepEqual(s.realRoots, [3]);
  assert.equal(s.root1Text, '3');
  assert.deepEqual(s.vertex, { h: 3, k: 0 });
  assert.equal(s.vertexForm, '(x - 3)²');
  assert.equal(s.factoredForm, '(x - 3)² = 0');
  assert.equal(s.concavity, 'up');
  assert.equal(s.vietaSum, 6);
  assert.equal(s.vietaProduct, 9);
  assert.ok(s.completingSquareSteps);
  assert.equal(s.completingSquareSteps.takeRoot, 'x - 3 = 0');
});

test('complex roots preset: x² + 2x + 5 = 0', () => {
  const res = solveQuadratic(1, 2, 5);
  if (!res.ok) assert.fail(res.error);
  const s = res.data;

  assert.equal(s.kind, 'complex');
  assert.equal(s.discriminant, -16);
  assert.deepEqual(s.realRoots, []);
  assert.deepEqual(s.complexRoot, { real: -1, imag: 2 });
  assert.equal(s.root1Text, '-1 + 2i');
  assert.equal(s.root2Text, '-1 - 2i');
  assert.deepEqual(s.vertex, { h: -1, k: 4 });
  assert.equal(s.vertexForm, '(x + 1)² + 4');
  assert.equal(s.factoredForm, null);
  assert.ok(s.completingSquareSteps);
  assert.equal(s.completingSquareSteps.takeRoot, 'x + 1 = ±2i');
});

test('pure imaginary unit roots: x² + 1 = 0', () => {
  const res = solveQuadratic(1, 0, 1);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.kind, 'complex');
  assert.equal(res.data.root1Text, 'i');
  assert.equal(res.data.root2Text, '-i');
});

test('opens downward preset: -2x² + 4x + 6 = 0', () => {
  const res = solveQuadratic(-2, 4, 6);
  if (!res.ok) assert.fail(res.error);
  const s = res.data;

  assert.equal(s.kind, 'two-real');
  assert.equal(s.equation, '-2x² + 4x + 6 = 0');
  assert.equal(s.discriminant, 64);
  assert.deepEqual(s.realRoots, [3, -1]);
  assert.deepEqual(s.vertex, { h: 1, k: 8 });
  assert.equal(s.vertexForm, '-2(x - 1)² + 8');
  assert.equal(s.factoredForm, '-2(x - 3)(x + 1) = 0');
  assert.equal(s.concavity, 'down');
  assert.equal(s.vietaSum, 2);
  assert.equal(s.vietaProduct, -3);
});

test('Citardauq numerical stability for huge b and tiny c relative to b²', () => {
  const res = solveQuadratic(1, 1e8, 1);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.kind, 'two-real');
  const [larger, smaller] = res.data.realRoots;
  // Sorted descending: larger ≈ -1e-8, smaller ≈ -1e8
  APPROX(larger, -1e-8, 1e-14);
  APPROX(smaller, -1e8, 1);
  // Residual check via Vieta product r1 * r2 === c / a === 1
  APPROX(larger * smaller, 1, 1e-6);
});

test('tiny linear coefficient with c = 0 stays two distinct real roots', () => {
  const res = solveQuadratic(1, -1e-7, 0);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.kind, 'two-real');
  APPROX(res.data.realRoots[0], 1e-7, 1e-15);
  assert.equal(res.data.realRoots[1], 0);
});

test('floating-point near-zero discriminant classified as double-real', () => {
  const res = solveQuadratic(0.3, -0.6, 0.3);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.kind, 'double-real');
  assert.equal(res.data.discriminant, 0);
  APPROX(res.data.realRoots[0], 1, 1e-12);
});

test('degenerate linear case: 2x - 6 = 0', () => {
  const res = solveQuadratic(0, 2, -6);
  if (!res.ok) assert.fail(res.error);
  const s = res.data;

  assert.equal(s.kind, 'linear');
  assert.equal(s.equation, '2x - 6 = 0');
  assert.equal(s.discriminant, null);
  assert.deepEqual(s.realRoots, [3]);
  assert.equal(s.yIntercept, -6);
  assert.equal(s.vertex, null);
  assert.ok(s.linearSteps);
  assert.equal(s.linearSteps.isolate, '2x = 6');
});

test('degenerate no-solution and infinite-solution cases', () => {
  const noSol = solveQuadratic(0, 0, 5);
  if (!noSol.ok) assert.fail(noSol.error);
  assert.equal(noSol.data.kind, 'no-solution');
  assert.equal(noSol.data.equation, '5 = 0');
  assert.deepEqual(noSol.data.realRoots, []);

  const inf = solveQuadratic(0, 0, 0);
  if (!inf.ok) assert.fail(inf.error);
  assert.equal(inf.data.kind, 'infinite');
  assert.equal(inf.data.equation, '0 = 0');
  assert.deepEqual(inf.data.realRoots, []);
});

test('input parsing and validation bounds', () => {
  assert.equal(parseCoefficient(' 42.5 '), 42.5);
  assert.equal(parseCoefficient('-0'), 0);
  assert.equal(parseCoefficient('1e-5'), 1e-5);
  assert.equal(parseCoefficient('.25'), 0.25);
  assert.equal(parseCoefficient(''), null);
  assert.equal(parseCoefficient('abc'), null);
  assert.equal(parseCoefficient('NaN'), null);
  assert.equal(parseCoefficient('Infinity'), null);
  assert.equal(parseCoefficient('1,5'), null);

  const nanRes = solveQuadratic(Number.NaN, 1, 1);
  assert.equal(nanRes.ok, false);
  if (!nanRes.ok) assert.equal(nanRes.error, 'invalid-number');

  const infRes = solveQuadratic(1, Number.POSITIVE_INFINITY, 1);
  assert.equal(infRes.ok, false);
  if (!infRes.ok) assert.equal(infRes.error, 'invalid-number');

  const overRes = solveQuadratic(MAX_COEFFICIENT + 1, 0, 0);
  assert.equal(overRes.ok, false);
  if (!overRes.ok) assert.equal(overRes.error, 'out-of-bounds');

  const negOverRes = solveQuadratic(0, -MAX_COEFFICIENT - 1, 0);
  assert.equal(negOverRes.ok, false);
  if (!negOverRes.ok) assert.equal(negOverRes.error, 'out-of-bounds');

  const atBound = solveQuadratic(MAX_COEFFICIENT, 0, -MAX_COEFFICIENT);
  if (!atBound.ok) assert.fail(atBound.error);
  assert.deepEqual(atBound.data.realRoots, [1, -1]);
});

test('formatting helpers handle signs, ones, and zero cleanly', () => {
  assert.equal(formatEquation(-1, 1, -1), '-x² + x - 1 = 0');
  assert.equal(formatEquation(1, 0, -4), 'x² - 4 = 0');
  assert.equal(formatVertexForm(1, 0, -4), 'x² - 4');
  assert.equal(formatVertexForm(-1, -2, 3), '-(x + 2)² + 3');
  assert.equal(formatComplex(0, 1, '+'), 'i');
  assert.equal(formatComplex(0, 1, '-'), '-i');
  assert.equal(formatComplex(3, 2, '-'), '3 - 2i');
  assert.equal(formatNumberPlain(-0), '0');
  assert.equal(evaluateFunction(1, -5, 6, 3), 0);
  assert.equal(evaluateFunction(1, -5, 6, 2), 0);
});

test('SVG parabola plot geometry generates valid finite coordinates for all kinds', () => {
  const cases = [
    { coeffs: [1, -5, 6] as const, roots: 2, hasVertex: true },
    { coeffs: [1, -6, 9] as const, roots: 1, hasVertex: true },
    { coeffs: [1, 2, 5] as const, roots: 0, hasVertex: true },
    { coeffs: [0, 2, -6] as const, roots: 1, hasVertex: false },
    { coeffs: [0, 0, 3] as const, roots: 0, hasVertex: false },
  ];

  for (const tc of cases) {
    const res = solveQuadratic(tc.coeffs[0], tc.coeffs[1], tc.coeffs[2]);
    if (!res.ok) assert.fail(res.error);
    const plot = computeParabolaPlot(res.data, 420, 280);

    assert.ok(plot.curvePath.startsWith('M '));
    assert.ok(!plot.curvePath.includes('NaN'));
    assert.ok(!plot.curvePath.includes('Infinity'));
    assert.equal(plot.rootPoints.length, tc.roots);
    assert.equal(Boolean(plot.vertexPoint), tc.hasVertex);
    assert.ok(plot.xTicks.length >= 2);
    assert.ok(plot.yTicks.length >= 2);
    assert.ok(Number.isFinite(plot.xMin) && Number.isFinite(plot.xMax));
    assert.ok(Number.isFinite(plot.yMin) && Number.isFinite(plot.yMax));
  }
});

test('nonzero coefficients too small to compute with are rejected, not silently wrong', () => {
  // b² and 4ac both underflowed to 0, which read as a double root although Δ < 0.
  const underflow = solveQuadratic(1e-200, 1e-200, 1e-200);
  assert.deepEqual(underflow, { ok: false, error: 'too-small' });
  // The root -1e309 overflowed and printed as 0.
  assert.deepEqual(solveQuadratic(1e-300, 1e9, 1), { ok: false, error: 'too-small' });
  assert.deepEqual(solveQuadratic(0, -1e-101, 1), { ok: false, error: 'too-small' });
  assert.deepEqual(solveQuadratic(parseCoefficient('1e-400')!, 2, 1), {
    ok: false,
    error: 'too-small',
  });
  assert.equal(parseCoefficient('0e5'), 0);
  assert.equal(parseCoefficient('-0.000'), 0);

  const atLimit = solveQuadratic(MIN_NONZERO_COEFFICIENT, MAX_COEFFICIENT, MAX_COEFFICIENT);
  if (!atLimit.ok) assert.fail(atLimit.error);
  assert.equal(atLimit.data.kind, 'two-real');
  assert.ok(atLimit.data.realRoots.every(Number.isFinite));
  assert.equal(atLimit.data.root2Text, '-1e+109');
});

test('small results keep five significant digits instead of six decimals', () => {
  assert.equal(formatNumberPlain(0.0000014), '0.0000014');
  assert.equal(formatNumberPlain(-0.000012345678), '-0.000012346');
  assert.equal(formatNumberPlain(0.000001), '0.000001');
  assert.equal(formatNumberPlain(0.001), '0.001');
  assert.equal(formatNumberPlain(1 / 3), '0.333333');
  assert.equal(formatNumberPlain(5e-7), '5e-7');

  const res = solveQuadratic(1000000, -3.7, 0);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.root1Text, '0.0000037');
});

test('whole numbers up to 2^53 print in full so the discriminant steps add up', () => {
  // Δ = 9999999996 and b² = 1e10 used to print as 1e+10, so the step read "1e+10 - 4 = 1e+10".
  const res = solveQuadratic(1, 100000, 1);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.discriminant, 9999999996);
  assert.equal(res.data.discriminantCalculation, '10000000000 - 4 = 9999999996');
  assert.equal(res.data.vertexForm, '(x + 50000)² - 2499999999');
  assert.equal(formatNumberPlain(1e9), '1000000000');
  assert.equal(formatNumberPlain(-2499999999), '-2499999999');
  // Above 2^53 a double is not guaranteed to be the exact integer, so exponent form stays.
  assert.equal(formatNumberPlain(1e16), '1e+16');
});

test('large integer coefficients keep the exact discriminant above 2^53', () => {
  // b² and 4ac round to the same double here, so a double-only discriminant reports one double root.
  const res = solveQuadratic(1e9, 999999998, 249999999);
  if (!res.ok) assert.fail(res.error);
  const s = res.data;

  assert.equal(s.kind, 'two-real');
  assert.equal(s.discriminant, 4);
  assert.equal(s.discriminantCalculation, '999999996000000004 - 999999996000000000 = 4');
  const roots = s.realRoots ?? [];
  assert.equal(roots.length, 2);
  assert.ok(Math.abs(roots[0] + 0.499999998) < 1e-12);
  assert.ok(Math.abs(roots[1] + 0.5) < 1e-12);
});

test('completing the square takes its right side from the discriminant, not a cancelling sum', () => {
  // -c/a + (b/2a)² rounded to -2.7756e-17, so two real roots read "(x + 0.5)² < 0" and "±0".
  const res = solveQuadratic(1e9, 999999998, 249999999);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.completingSquareSteps?.factoredSquare, '(x + 0.5)² = 1e-18');
  assert.equal(res.data.completingSquareSteps?.takeRoot, 'x + 0.5 = ±1e-9');
});

test('a negative denominator is bracketed in the simplified formula step', () => {
  const simplified = (a: number, b: number, c: number) => {
    const res = solveQuadratic(a, b, c);
    if (!res.ok) assert.fail(res.error);
    return res.data.quadraticSteps?.simplified;
  };
  assert.equal(simplified(-2, 4, 6), 'x = (-4 ± 8) / (-4)');
  assert.equal(simplified(-1, -2, -1), 'x = 2 / (-2)');
  assert.equal(simplified(-1, 0, -4), 'x = (0 ± 4i) / (-2)');
});
