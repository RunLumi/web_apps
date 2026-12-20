import assert from 'node:assert/strict';
import test from 'node:test';
import {
  angleToRadians,
  computeCircleDiagram,
  formatCircleNumber,
  formatPiRatio,
  MAX_RADIUS,
  parseCircleInput,
  radiansToAngle,
  solveCircle,
  type CircleMode,
  type Point2D,
} from '../src/apps/circle-arc-sector-calculator/circle.ts';

const EPS = 1e-5;

function assertClose(actual: number, expected: number, eps: number = EPS, message?: string) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    message ??
      `Expected ${actual} to be within ${eps} of ${expected} (diff=${Math.abs(actual - expected)})`,
  );
}

test('default worked example: r = 10, θ = 90° matches all 13 properties exactly', () => {
  const res = solveCircle('r-theta', 10, 90, { angleUnit: 'deg' });
  if (!res.ok) assert.fail(res.error);
  const s = res.solution;

  assertClose(s.radius, 10);
  assertClose(s.diameter, 20);
  assertClose(s.circumference, 20 * Math.PI);
  assertClose(s.circleArea, 100 * Math.PI);
  assertClose(s.angleDeg, 90);
  assertClose(s.angleRad, Math.PI / 2);
  assertClose(s.angleGon, 100);
  assertClose(s.turns, 0.25);
  assert.equal(s.piRatio, 'π/2');
  assertClose(s.arcLength, 5 * Math.PI);
  assertClose(s.chordLength, 10 * Math.SQRT2);
  assertClose(s.apothem, 5 * Math.SQRT2);
  assertClose(s.signedApothem, 5 * Math.SQRT2);
  assertClose(s.sagitta, 10 - 5 * Math.SQRT2);
  assertClose(s.sectorArea, 25 * Math.PI);
  assertClose(s.segmentArea, 25 * Math.PI - 50);
  assertClose(s.sectorPerimeter, 20 + 5 * Math.PI);
  assertClose(s.segmentPerimeter, 10 * Math.SQRT2 + 5 * Math.PI);
  assert.equal(s.arcType, 'minor');

  // Verify displayed rounded numbers cited in en.json / vi.json example
  assert.equal(formatCircleNumber(s.circumference, 4), '62.8319');
  assert.equal(formatCircleNumber(s.circleArea, 4), '314.1593');
  assert.equal(formatCircleNumber(s.arcLength, 4), '15.708');
  assert.equal(formatCircleNumber(s.chordLength, 4), '14.1421');
  assert.equal(formatCircleNumber(s.apothem, 4), '7.0711');
  assert.equal(formatCircleNumber(s.sagitta, 4), '2.9289');
  assert.equal(formatCircleNumber(s.sectorArea, 4), '78.5398');
  assert.equal(formatCircleNumber(s.segmentArea, 4), '28.5398');
  assert.equal(formatCircleNumber(s.sectorPerimeter, 4), '35.708');
  assert.equal(formatCircleNumber(s.segmentPerimeter, 4), '29.8501');
});

test('all 8 solving modes reproduce the same circle (r=10, θ=90°)', () => {
  const cases: readonly [CircleMode, number, number, 'deg' | 'rad' | 'gon'][] = [
    ['r-theta', 10, 90, 'deg'],
    ['d-theta', 20, Math.PI / 2, 'rad'],
    ['r-arc', 10, 5 * Math.PI, 'deg'],
    ['r-chord', 10, 10 * Math.SQRT2, 'deg'],
    ['r-sagitta', 10, 10 - 5 * Math.SQRT2, 'deg'],
    ['chord-sagitta', 10 * Math.SQRT2, 10 - 5 * Math.SQRT2, 'deg'],
    ['r-sector', 10, 25 * Math.PI, 'deg'],
    ['arc-theta', 5 * Math.PI, 100, 'gon'],
  ];

  for (const [mode, v1, v2, unit] of cases) {
    const res = solveCircle(mode, v1, v2, { angleUnit: unit });
    if (!res.ok) assert.fail(`${mode} failed: ${res.error}`);
    assertClose(res.solution.radius, 10, 1e-5, `${mode} radius`);
    assertClose(res.solution.angleDeg, 90, 1e-4, `${mode} angleDeg`);
    assertClose(res.solution.sectorArea, 25 * Math.PI, 1e-4, `${mode} sectorArea`);
  }
});

test('Stone Arch preset (c = 12, h = 2) uses exact arch formula R = h/2 + c²/(8h)', () => {
  const res = solveCircle('chord-sagitta', 12, 2);
  if (!res.ok) assert.fail(res.error);
  const s = res.solution;

  assertClose(s.radius, 10);
  assertClose(s.diameter, 20);
  assertClose(s.apothem, 8);
  assertClose(s.sagitta, 2);
  assertClose(s.chordLength, 12);
  assertClose(s.angleDeg, 2 * Math.asin(0.6) * (180 / Math.PI));
  assertClose(s.segmentArea, s.sectorArea - 48);
  assert.equal(s.arcType, 'minor');
  assert.equal(s.formulas[0]?.id, 'radius');
});

test('handles semicircle (180°), reflex angles (240°), major chord branch, and full circle (360°)', () => {
  const semi = solveCircle('r-theta', 10, 180);
  if (!semi.ok) assert.fail(semi.error);
  assert.equal(semi.solution.arcType, 'semicircle');
  assert.equal(semi.solution.piRatio, 'π');
  assertClose(semi.solution.chordLength, 20);
  assertClose(semi.solution.sagitta, 10);
  assertClose(semi.solution.apothem, 0);
  assertClose(semi.solution.segmentArea, 50 * Math.PI);
  assertClose(semi.solution.sectorArea, 50 * Math.PI);

  const reflex = solveCircle('r-theta', 10, 240);
  if (!reflex.ok) assert.fail(reflex.error);
  assert.equal(reflex.solution.arcType, 'major');
  assert.equal(reflex.solution.piRatio, '4π/3');
  assertClose(reflex.solution.chordLength, 10 * Math.sqrt(3));
  assertClose(reflex.solution.sagitta, 15);
  assertClose(reflex.solution.signedApothem, -5);
  assertClose(reflex.solution.apothem, 5);
  // Segment area = sector area + triangle area (since chord is on far side of center)
  assertClose(
    reflex.solution.segmentArea,
    reflex.solution.sectorArea + 0.5 * reflex.solution.chordLength * 5,
  );

  // Reflex arc via chord-sagitta with h > r
  const reflexFromCH = solveCircle('chord-sagitta', 10 * Math.sqrt(3), 15);
  if (!reflexFromCH.ok) assert.fail(reflexFromCH.error);
  assertClose(reflexFromCH.solution.radius, 10);
  assertClose(reflexFromCH.solution.angleDeg, 240);
  assert.equal(reflexFromCH.solution.arcType, 'major');

  // Major arc branch via r-chord
  const majorChord = solveCircle('r-chord', 10, 10 * Math.sqrt(3), { preferMajor: true });
  if (!majorChord.ok) assert.fail(majorChord.error);
  assertClose(majorChord.solution.angleDeg, 240);
  assert.equal(majorChord.solution.arcType, 'major');

  const full = solveCircle('r-theta', 10, 360);
  if (!full.ok) assert.fail(full.error);
  assert.equal(full.solution.arcType, 'full');
  assert.equal(full.solution.piRatio, '2π');
  assertClose(full.solution.arcLength, 20 * Math.PI);
  assertClose(full.solution.chordLength, 0);
  assertClose(full.solution.sagitta, 20);
  assertClose(full.solution.sectorArea, 100 * Math.PI);
  assertClose(full.solution.segmentArea, 100 * Math.PI);
  assertClose(full.solution.turns, 1);
  assertClose(full.solution.sectorPerimeter, 20 + 20 * Math.PI);
  assertClose(full.solution.segmentPerimeter, 20 * Math.PI);
});

test('60° wedge preset matches exact trigonometric identities', () => {
  const res = solveCircle('r-theta', 10, 60);
  if (!res.ok) assert.fail(res.error);
  const s = res.solution;
  assert.equal(s.piRatio, 'π/3');
  assertClose(s.chordLength, 10); // Equilateral triangle
  assertClose(s.apothem, 5 * Math.sqrt(3));
  assertClose(s.sagitta, 10 - 5 * Math.sqrt(3));
  assertClose(s.sectorArea, (100 * Math.PI) / 6);
  assertClose(s.segmentArea, (100 * Math.PI) / 6 - 25 * Math.sqrt(3));
});

test('angle unit conversions and formatPiRatio cover common fractions', () => {
  assertClose(angleToRadians(180, 'deg'), Math.PI);
  assertClose(angleToRadians(200, 'gon'), Math.PI);
  assertClose(angleToRadians(Math.PI, 'rad'), Math.PI);

  assertClose(radiansToAngle(Math.PI / 2, 'deg'), 90);
  assertClose(radiansToAngle(Math.PI / 2, 'gon'), 100);
  assertClose(radiansToAngle(Math.PI / 2, 'rad'), Math.PI / 2);

  assert.equal(formatPiRatio(Math.PI / 6), 'π/6');
  assert.equal(formatPiRatio(Math.PI / 4), 'π/4');
  assert.equal(formatPiRatio(Math.PI / 3), 'π/3');
  assert.equal(formatPiRatio(Math.PI / 2), 'π/2');
  assert.equal(formatPiRatio((3 * Math.PI) / 4), '3π/4');
  assert.equal(formatPiRatio(Math.PI), 'π');
  assert.equal(formatPiRatio((3 * Math.PI) / 2), '3π/2');
  assert.equal(formatPiRatio(2 * Math.PI), '2π');
  assert.equal(formatPiRatio(1.23456), null);
});

test('rejects invalid, non-positive, and out-of-bounds inputs with specific error codes', () => {
  const errNaN = solveCircle('r-theta', Number.NaN, 90);
  assert.equal(errNaN.ok, false);
  if (!errNaN.ok) assert.equal(errNaN.error, 'invalidNumber');

  const errZero = solveCircle('r-theta', 0, 90);
  assert.equal(errZero.ok, false);
  if (!errZero.ok) assert.equal(errZero.error, 'nonPositive');

  const errNeg = solveCircle('chord-sagitta', -5, 2);
  assert.equal(errNeg.ok, false);
  if (!errNeg.ok) assert.equal(errNeg.error, 'nonPositive');

  const errRadius = solveCircle('r-theta', MAX_RADIUS + 1, 90);
  assert.equal(errRadius.ok, false);
  if (!errRadius.ok) assert.equal(errRadius.error, 'radiusOutOfBounds');

  const errHugeArch = solveCircle('chord-sagitta', 100000, 0.01);
  assert.equal(errHugeArch.ok, false);
  if (!errHugeArch.ok) assert.equal(errHugeArch.error, 'radiusOutOfBounds');

  const errAngle = solveCircle('r-theta', 10, 361, { angleUnit: 'deg' });
  assert.equal(errAngle.ok, false);
  if (!errAngle.ok) assert.equal(errAngle.error, 'angleOutOfBounds');

  const errGon = solveCircle('r-theta', 10, 405, { angleUnit: 'gon' });
  assert.equal(errGon.ok, false);
  if (!errGon.ok) assert.equal(errGon.error, 'angleOutOfBounds');

  const errArc = solveCircle('r-arc', 10, 70);
  assert.equal(errArc.ok, false);
  if (!errArc.ok) assert.equal(errArc.error, 'arcTooLong');

  const errChord = solveCircle('r-chord', 10, 21);
  assert.equal(errChord.ok, false);
  if (!errChord.ok) assert.equal(errChord.error, 'chordTooLong');

  const errSagitta = solveCircle('r-sagitta', 10, 21);
  assert.equal(errSagitta.ok, false);
  if (!errSagitta.ok) assert.equal(errSagitta.error, 'sagittaTooLarge');

  const errSector = solveCircle('r-sector', 10, 320);
  assert.equal(errSector.ok, false);
  if (!errSector.ok) assert.equal(errSector.error, 'sectorAreaTooLarge');
});

test('computeCircleDiagram produces valid in-bounds SVG coordinates for minor, semi, reflex, and full circles', () => {
  const angles: readonly number[] = [45, 60, 90, 180, 240, 360];
  for (const deg of angles) {
    const res = solveCircle('r-theta', 10, deg);
    if (!res.ok) assert.fail(`deg=${deg} failed: ${res.error}`);
    const d = computeCircleDiagram(res.solution);

    assert.equal(d.width, 320);
    assert.equal(d.height, 320);
    assert.ok(d.sectorPath.startsWith('M '));
    assert.ok(d.segmentPath.startsWith('M '));
    assert.ok(d.arcPath.startsWith('M '));
    assert.ok(!d.sectorPath.includes('NaN'));
    assert.ok(!d.segmentPath.includes('NaN'));
    assert.ok(!d.arcPath.includes('NaN'));

    const points: Point2D[] = [
      d.p1,
      d.p2,
      d.apex,
      d.chordMid,
      d.labelArc,
      d.labelSagitta,
      d.labelRadius,
      d.labelAngle,
      d.labelCenter,
    ];
    if (d.labelChord) points.push(d.labelChord);
    if (d.labelApothem) points.push(d.labelApothem);

    for (const p of points) {
      assert.ok(p.x >= 0 && p.x <= 320, `x out of bounds for ${deg}°: ${p.x}`);
      assert.ok(p.y >= 0 && p.y <= 320, `y out of bounds for ${deg}°: ${p.y}`);
    }

    if (deg === 360) {
      assert.equal(d.chordLine, null);
      assert.equal(d.apothemLine, null);
      assert.equal(d.isFull, true);
    } else if (deg === 180) {
      assert.equal(d.apothemLine, null);
      assert.equal(d.isSemicircle, true);
      assert.ok(d.chordLine !== null);
    } else if (deg === 240) {
      assert.equal(d.isReflex, true);
      assert.ok(d.apothemLine !== null);
      assert.ok(d.chordLine !== null);
    }
  }
});

test('parseCircleInput and formatCircleNumber handle valid and edge values', () => {
  assert.equal(parseCircleInput('12.5'), 12.5);
  assert.equal(parseCircleInput('  3e2  '), 300);
  assert.equal(parseCircleInput(''), null);
  assert.equal(parseCircleInput('abc'), null);
  assert.equal(parseCircleInput('10cm'), null);
  assert.equal(parseCircleInput('NaN'), null);

  assert.equal(formatCircleNumber(0, 4), '0');
  assert.equal(formatCircleNumber(-0, 4), '0');
  assert.equal(formatCircleNumber(15.7079632679, 4), '15.708');
  assert.equal(formatCircleNumber(90, 2), '90');
  assert.ok(formatCircleNumber(1e9, 4).includes('e+'));
});
