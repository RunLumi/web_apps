import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeSegment,
  buildSummaryText,
  clipLineToViewport,
  computeViewport,
  formatPointExact,
  formatRational,
  makeRational,
  parseRational,
  parseSectionK,
  simplifyRadicalFromSquared,
  snapToGrid,
} from '../src/apps/coordinate-geometry-calculator/coordGeo.ts';

const pt = (x: string, y: string) => {
  const rx = parseRational(x);
  const ry = parseRational(y);
  assert.equal(rx.ok, true, `Expected valid x: ${x}`);
  assert.equal(ry.ok, true, `Expected valid y: ${y}`);
  return { x: rx.value, y: ry.value };
};

test('parseRational handles integers, decimals, unicode minus, and fractions', () => {
  const r1 = parseRational('−3/4');
  assert.equal(r1.ok, true);
  if (r1.ok) assert.equal(formatRational(r1.value), '−3/4');

  const r2 = parseRational('1.25');
  assert.equal(r2.ok, true);
  if (r2.ok) assert.equal(formatRational(r2.value), '5/4');

  const r3 = parseRational('6/4');
  assert.equal(r3.ok, true);
  if (r3.ok) assert.equal(formatRational(r3.value), '3/2');
});

test('parseRational rejects invalid, empty, zero-denominator, excessive decimals, and out-of-bounds', () => {
  assert.deepEqual(parseRational('   '), { ok: false, error: 'empty' });
  assert.deepEqual(parseRational('abc'), { ok: false, error: 'invalid_number' });
  assert.deepEqual(parseRational('1/2/3'), { ok: false, error: 'invalid_number' });
  assert.deepEqual(parseRational('5/0'), { ok: false, error: 'division_by_zero' });
  assert.deepEqual(parseRational('1.1234567'), { ok: false, error: 'too_many_decimals' });
  assert.deepEqual(parseRational('1000001'), { ok: false, error: 'out_of_bounds' });
});

test('parseSectionK enforces [-1, 2] bounds', () => {
  const okMid = parseSectionK('0.5');
  assert.equal(okMid.ok, true);
  const okExt = parseSectionK('-1');
  assert.equal(okExt.ok, true);
  const badLow = parseSectionK('-1.1');
  assert.deepEqual(badLow, { ok: false, error: 'invalid_ratio' });
  const badHigh = parseSectionK('2.5');
  assert.deepEqual(badHigh, { ok: false, error: 'invalid_ratio' });
});

test('worked example: A(1, 2), B(5, 4), test point P(3, 8)', () => {
  const res = analyzeSegment(pt('1', '2'), pt('5', '4'), makeRational(1n, 2n), pt('3', '8'));
  assert.equal(res.isCoincident, false);
  assert.equal(formatRational(res.dx), '4');
  assert.equal(formatRational(res.dy), '2');
  assert.equal(res.slopeKind, 'oblique');
  assert.equal(res.slopeText, '1/2');
  assert.equal(res.slopeNum, 0.5);
  assert.ok(Math.abs((res.inclinationDeg ?? 0) - 26.565051) < 1e-4);
  assert.ok(Math.abs((res.inclinationRad ?? 0) - 0.463648) < 1e-4);

  assert.equal(res.distanceRadical.text, '2√5');
  assert.equal(res.distanceRadical.rawText, '√20');
  assert.ok(Math.abs(res.distance - Math.sqrt(20)) < 1e-10);
  assert.equal(formatRational(res.manhattan), '6');
  assert.equal(formatRational(res.chebyshev), '4');
  assert.equal(formatPointExact(res.midpoint), '(3, 3)');

  assert.equal(res.slopeInterceptEq, 'y = (1/2)x + 3/2');
  assert.equal(res.pointSlopeEq, 'y − 2 = (1/2)(x − 1)');
  assert.equal(res.standardForm?.equation, 'x − 2y = −3');
  assert.equal(res.xIntercept.kind, 'point');
  if (res.xIntercept.kind === 'point') assert.equal(res.xIntercept.label, '(−3, 0)');
  assert.equal(res.yIntercept.kind, 'point');
  if (res.yIntercept.kind === 'point') assert.equal(res.yIntercept.label, '(0, 3/2)');

  assert.equal(res.perpBisector?.slopeText, '−2');
  assert.equal(res.perpBisector?.slopeInterceptEq, 'y = −2x + 9');
  assert.equal(res.perpBisector?.standardForm.equation, '2x + y = 9');

  assert.ok(res.testPoint);
  assert.equal(res.testPoint.isCollinear, false);
  assert.equal(res.testPoint.side, 'left');
  assert.equal(res.testPoint.distanceToLineRadical?.text, '2√5');
  assert.equal(formatPointExact(res.testPoint.nearestOnLine), '(5, 4)');
  assert.equal(formatRational(res.testPoint.projectionT), '1');
  assert.equal(res.testPoint.projectionOnSegment, true);
});

test('classic 3-4-5 triangle has exact integer distance 5', () => {
  const res = analyzeSegment(pt('0', '0'), pt('3', '4'));
  assert.equal(res.slopeText, '4/3');
  assert.equal(res.distance, 5);
  assert.equal(res.distanceRadical.text, '5');
  assert.equal(res.distanceRadical.isRational, true);
  assert.equal(res.slopeInterceptEq, 'y = (4/3)x');
  assert.equal(res.standardForm?.equation, '4x − 3y = 0');
  assert.equal(formatPointExact(res.midpoint), '(3/2, 2)');
});

test('negative slope reports inclination in [90, 180) and negative pitch angle', () => {
  const res = analyzeSegment(pt('-2', '5'), pt('4', '-3'));
  assert.equal(res.slopeText, '−4/3');
  assert.ok(res.inclinationDeg !== null && res.inclinationDeg > 120 && res.inclinationDeg < 130);
  assert.ok(res.pitchDeg !== null && res.pitchDeg < -50 && res.pitchDeg > -60);
  assert.equal(res.distanceRadical.text, '10');
  assert.equal(formatPointExact(res.midpoint), '(1, 1)');
  assert.equal(res.standardForm?.equation, '4x + 3y = 7');
  assert.equal(res.perpBisector?.slopeText, '3/4');
});

test('horizontal line handles zero slope, no x-intercept, and vertical bisector', () => {
  const res = analyzeSegment(pt('-3', '2'), pt('5', '2'), makeRational(1n, 2n), pt('1', '5'));
  assert.equal(res.slopeKind, 'horizontal');
  assert.equal(res.slopeText, '0');
  assert.equal(res.inclinationDeg, 0);
  assert.equal(res.slopeInterceptEq, 'y = 2');
  assert.equal(res.standardForm?.equation, 'y = 2');
  assert.deepEqual(res.xIntercept, { kind: 'none' });
  assert.equal(res.yIntercept.kind, 'point');
  if (res.yIntercept.kind === 'point') assert.equal(res.yIntercept.label, '(0, 2)');
  assert.equal(res.perpBisector?.kind, 'vertical');
  assert.equal(res.perpBisector?.slopeInterceptEq, 'x = 1');
  assert.equal(res.testPoint?.distanceToLine, 3);
  assert.equal(formatPointExact(res.testPoint!.nearestOnLine), '(1, 2)');
});

test('vertical line handles undefined slope, 90 deg, no y-intercept, and horizontal bisector', () => {
  const res = analyzeSegment(pt('3', '-2'), pt('3', '4'), makeRational(1n, 2n), pt('-1', '1'));
  assert.equal(res.slopeKind, 'vertical');
  assert.equal(res.slope, null);
  assert.equal(res.inclinationDeg, 90);
  assert.equal(res.slopeInterceptEq, 'x = 3');
  assert.equal(res.standardForm?.equation, 'x = 3');
  assert.equal(res.xIntercept.kind, 'point');
  if (res.xIntercept.kind === 'point') assert.equal(res.xIntercept.label, '(3, 0)');
  assert.deepEqual(res.yIntercept, { kind: 'none' });
  assert.equal(res.perpBisector?.kind, 'horizontal');
  assert.equal(res.perpBisector?.slopeInterceptEq, 'y = 1');
  assert.equal(res.testPoint?.distanceToLine, 4);
  assert.equal(formatPointExact(res.testPoint!.nearestOnLine), '(3, 1)');
});

test('axes report all intercepts when line coincides with x-axis or y-axis', () => {
  const xAxis = analyzeSegment(pt('-2', '0'), pt('4', '0'));
  assert.deepEqual(xAxis.xIntercept, { kind: 'all' });
  const yAxis = analyzeSegment(pt('0', '-2'), pt('0', '4'));
  assert.deepEqual(yAxis.yIntercept, { kind: 'all' });
});

test('coincident points are handled cleanly without throwing', () => {
  const res = analyzeSegment(pt('2', '-3'), pt('2', '-3'));
  assert.equal(res.isCoincident, true);
  assert.equal(res.distance, 0);
  assert.equal(res.distanceRadical.text, '0');
  assert.equal(res.slopeKind, 'undefined');
  assert.equal(res.slopeInterceptEq, null);
  assert.equal(res.perpBisector, null);
  assert.equal(formatPointExact(res.midpoint), '(2, −3)');
});

test('radical simplification handles integer, fractional, and exact square cases', () => {
  assert.equal(simplifyRadicalFromSquared(makeRational(0n, 1n)).text, '0');
  assert.equal(simplifyRadicalFromSquared(makeRational(25n, 1n)).text, '5');
  assert.equal(simplifyRadicalFromSquared(makeRational(20n, 1n)).text, '2√5');
  assert.equal(simplifyRadicalFromSquared(makeRational(72n, 1n)).text, '6√2');
  assert.equal(simplifyRadicalFromSquared(makeRational(1n, 2n)).text, '√2/2');
  assert.equal(simplifyRadicalFromSquared(makeRational(9n, 4n)).text, '3/2');
});

test('section ratio supports internal, endpoints, and external division', () => {
  const a = pt('0', '0');
  const b = pt('4', '8');
  const internal = analyzeSegment(a, b, makeRational(1n, 4n));
  assert.equal(internal.sectionKind, 'internal');
  assert.equal(formatPointExact(internal.sectionPoint), '(1, 2)');
  assert.equal(internal.sectionRatioText, '1/4 : 3/4');

  const extB = analyzeSegment(a, b, makeRational(3n, 2n));
  assert.equal(extB.sectionKind, 'externalB');
  assert.equal(formatPointExact(extB.sectionPoint), '(6, 12)');

  const extA = analyzeSegment(a, b, makeRational(-1n, 2n));
  assert.equal(extA.sectionKind, 'externalA');
  assert.equal(formatPointExact(extA.sectionPoint), '(−2, −4)');

  const atA = analyzeSegment(a, b, makeRational(0n, 1n));
  assert.equal(atA.sectionKind, 'atA');
  const atB = analyzeSegment(a, b, makeRational(1n, 1n));
  assert.equal(atB.sectionKind, 'atB');
});

test('collinear test point and outside-segment distance work properly', () => {
  const collinear = analyzeSegment(pt('0', '0'), pt('2', '2'), makeRational(1n, 2n), pt('5', '5'));
  assert.equal(collinear.testPoint?.isCollinear, true);
  assert.equal(collinear.testPoint?.side, 'on');
  assert.equal(collinear.testPoint?.distanceToLine, 0);
  assert.equal(collinear.testPoint?.projectionOnSegment, false);
  // Nearest point on segment AB is B(2,2), distance = sqrt(9+9) = 3*sqrt(2)
  assert.ok(Math.abs((collinear.testPoint?.distanceToSegment ?? 0) - 3 * Math.SQRT2) < 1e-10);
});

test('viewport, line clipping, snapToGrid, and buildSummaryText return clean output', () => {
  const res = analyzeSegment(pt('1', '2'), pt('5', '4'), makeRational(1n, 2n), pt('3', '8'));
  const vp = computeViewport(res, { includeTestPoint: true, includeIntercepts: true });
  assert.ok(vp.minX < 1 && vp.maxX > 5 && vp.minY < 2 && vp.maxY > 8);
  assert.ok(vp.step > 0);
  const clipped = clipLineToViewport(res.standardForm!, vp);
  assert.ok(clipped && clipped.length === 2);
  assert.equal(snapToGrid(2.34, 1), 2.5);
  const summary = buildSummaryText(res);
  assert.match(summary, /2√5/);
  assert.match(summary, /x − 2y = −3/);
  assert.match(summary, /y = −2x \+ 9/);
});
