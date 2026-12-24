import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import {
  breaksTriangleInequality,
  computeTriangleDiagram,
  formatTriangleNumber,
  MAX_SIDE,
  parseTriangleInput,
  solveTriangle,
} from '../src/apps/triangle-solver/triangle.ts';

const EPS = 1e-6;

function assertClose(actual: number, expected: number, eps = EPS, message?: string) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    message ??
      `Expected ${actual} to be within ${eps} of ${expected} (diff=${Math.abs(actual - expected)})`,
  );
}

test('SSS 3-4-5 worked example matches exact geometry', () => {
  const sol = solveTriangle('sss', 3, 4, 5);
  assert.ok(sol !== null);
  assertClose(sol.a, 3);
  assertClose(sol.b, 4);
  assertClose(sol.c, 5);
  assertClose(sol.angleA, 36.8698976458, 1e-6);
  assertClose(sol.angleB, 53.1301023542, 1e-6);
  assertClose(sol.angleC, 90);
  assertClose(sol.perimeter, 12);
  assertClose(sol.semiperimeter, 6);
  assertClose(sol.area, 6);
  assertClose(sol.heightA, 4);
  assertClose(sol.heightB, 3);
  assertClose(sol.heightC, 2.4);
  assertClose(sol.inradius, 1);
  assertClose(sol.circumradius, 2.5);
  assert.equal(sol.typeBySides, 'scalene');
  assert.equal(sol.typeByAngles, 'right');
});

test('SSS presets: 5-5-5 equilateral acute and 5-5-6 isosceles acute', () => {
  const eq = solveTriangle('sss', 5, 5, 5);
  assert.ok(eq !== null);
  assertClose(eq.angleA, 60);
  assertClose(eq.angleB, 60);
  assertClose(eq.angleC, 60);
  assertClose(eq.area, (25 * Math.sqrt(3)) / 4);
  assertClose(eq.perimeter, 15);
  assert.equal(eq.typeBySides, 'equilateral');
  assert.equal(eq.typeByAngles, 'acute');

  const iso = solveTriangle('sss', 5, 5, 6);
  assert.ok(iso !== null);
  assertClose(iso.area, 12);
  assertClose(iso.perimeter, 16);
  assertClose(iso.inradius, 1.5);
  assertClose(iso.circumradius, 3.125);
  assertClose(iso.angleA, iso.angleB);
  assert.equal(iso.typeBySides, 'isosceles');
  assert.equal(iso.typeByAngles, 'acute');
});

test('SSS classifies obtuse scalene and right isosceles triangles', () => {
  const obtuse = solveTriangle('sss', 2, 3, 4);
  assert.ok(obtuse !== null);
  assert.equal(obtuse.typeBySides, 'scalene');
  assert.equal(obtuse.typeByAngles, 'obtuse');
  assertClose(obtuse.angleA + obtuse.angleB + obtuse.angleC, 180);

  const isoRight = solveTriangle('sss', 1, 1, Math.SQRT2);
  assert.ok(isoRight !== null);
  assert.equal(isoRight.typeBySides, 'isosceles');
  assert.equal(isoRight.typeByAngles, 'right');
  assertClose(isoRight.angleA, 45);
  assertClose(isoRight.angleB, 45);
  assertClose(isoRight.angleC, 90);
});

test('SAS solves right and equilateral triangles accurately', () => {
  const right = solveTriangle('sas', 3, 90, 4);
  assert.ok(right !== null);
  assertClose(right.c, 5);
  assertClose(right.area, 6);
  assertClose(right.angleA, 36.8698976458, 1e-6);
  assertClose(right.angleB, 53.1301023542, 1e-6);
  assertClose(right.angleC, 90);
  assert.equal(right.typeBySides, 'scalene');
  assert.equal(right.typeByAngles, 'right');

  const eq = solveTriangle('sas', 5, 60, 5);
  assert.ok(eq !== null);
  assertClose(eq.c, 5);
  assertClose(eq.angleA, 60);
  assertClose(eq.angleB, 60);
  assert.equal(eq.typeBySides, 'equilateral');
  assert.equal(eq.typeByAngles, 'acute');
});

test('ASA solves triangles using Law of Sines', () => {
  const sol = solveTriangle('asa', 36.86989764584402, 5, 53.13010235415598);
  assert.ok(sol !== null);
  assertClose(sol.a, 3, 1e-5);
  assertClose(sol.b, 4, 1e-5);
  assertClose(sol.c, 5, 1e-5);
  assertClose(sol.angleC, 90, 1e-5);
  assertClose(sol.area, 6, 1e-5);
  assert.equal(sol.typeByAngles, 'right');

  const eq = solveTriangle('asa', 60, 5, 60);
  assert.ok(eq !== null);
  assertClose(eq.a, 5);
  assertClose(eq.b, 5);
  assertClose(eq.c, 5);
  assert.equal(eq.typeBySides, 'equilateral');
});

test('AAS solves triangles using Law of Sines', () => {
  const sol = solveTriangle('aas', 36.86989764584402, 53.13010235415598, 3);
  assert.ok(sol !== null);
  assertClose(sol.a, 3, 1e-5);
  assertClose(sol.b, 4, 1e-5);
  assertClose(sol.c, 5, 1e-5);
  assertClose(sol.angleC, 90, 1e-5);
  assertClose(sol.area, 6, 1e-5);

  const halfRight = solveTriangle('aas', 30, 60, 5);
  assert.ok(halfRight !== null);
  assertClose(halfRight.b, 5 * Math.sqrt(3));
  assertClose(halfRight.c, 10);
  assertClose(halfRight.angleC, 90);
  assert.equal(halfRight.typeByAngles, 'right');
});

test('rejects invalid triangle inequalities, angle sums, and out-of-bounds values', () => {
  // Degenerate and impossible SSS
  assert.equal(solveTriangle('sss', 1, 2, 3), null);
  assert.equal(solveTriangle('sss', 1, 2, 10), null);
  assert.equal(solveTriangle('sss', 10, 2, 2), null);
  assert.equal(solveTriangle('sss', 0, 4, 5), null);
  assert.equal(solveTriangle('sss', -3, 4, 5), null);
  assert.equal(solveTriangle('sss', MAX_SIDE + 1, MAX_SIDE, MAX_SIDE), null);

  // Invalid angles / sums
  assert.equal(solveTriangle('sas', 3, 0, 4), null);
  assert.equal(solveTriangle('sas', 3, 180, 4), null);
  assert.equal(solveTriangle('sas', 3, -45, 4), null);
  assert.equal(solveTriangle('asa', 90, 5, 90), null);
  assert.equal(solveTriangle('asa', 120, 5, 70), null);
  assert.equal(solveTriangle('aas', 100, 80, 5), null);
  assert.equal(solveTriangle('aas', 100, 90, 5), null);

  // Non-finite inputs
  assert.equal(solveTriangle('sss', Number.NaN, 4, 5), null);
  assert.equal(solveTriangle('sss', Number.POSITIVE_INFINITY, 4, 5), null);
  assert.equal(solveTriangle('sas', 3, Number.NaN, 4), null);
});

test('accepts large valid triangles at MAX_SIDE boundary', () => {
  const big = solveTriangle('sss', MAX_SIDE, MAX_SIDE, MAX_SIDE);
  assert.ok(big !== null);
  assertClose(big.angleA, 60);
  assertClose(big.perimeter, 3 * MAX_SIDE, 1);
  assert.equal(big.typeBySides, 'equilateral');
  assert.equal(big.typeByAngles, 'acute');

  const bigRight = solveTriangle('sas', MAX_SIDE, 90, MAX_SIDE);
  assert.ok(bigRight !== null);
  assertClose(bigRight.c, Math.SQRT2 * MAX_SIDE, 1);
  assert.equal(bigRight.typeByAngles, 'right');
});

test('computeTriangleDiagram stays within 260x180 viewBox and marks right angles', () => {
  const right = solveTriangle('sss', 3, 4, 5)!;
  const diag = computeTriangleDiagram(right);
  assert.equal(diag.width, 260);
  assert.equal(diag.height, 180);
  assert.ok(diag.rightAngleMarker !== null);

  const pts = [
    diag.vertexA,
    diag.vertexB,
    diag.vertexC,
    diag.labelA,
    diag.labelB,
    diag.labelC,
    diag.labelSideA,
    diag.labelSideB,
    diag.labelSideC,
  ];
  for (const p of pts) {
    assert.ok(p.x >= 0 && p.x <= 260, `x out of bounds: ${p.x}`);
    assert.ok(p.y >= 0 && p.y <= 180, `y out of bounds: ${p.y}`);
  }

  const eq = solveTriangle('sss', 5, 5, 5)!;
  assert.equal(computeTriangleDiagram(eq).rightAngleMarker, null);
});

test('parseTriangleInput and formatTriangleNumber handle valid and invalid text', () => {
  assert.equal(parseTriangleInput('3.5'), 3.5);
  assert.equal(parseTriangleInput('  12  '), 12);
  assert.equal(parseTriangleInput('1e3'), 1000);
  assert.equal(parseTriangleInput(''), null);
  assert.equal(parseTriangleInput('abc'), null);
  assert.equal(parseTriangleInput('3px'), null);
  assert.equal(parseTriangleInput('Infinity'), null);

  assert.equal(formatTriangleNumber(36.8698976, 2), '36.87');
  assert.equal(formatTriangleNumber(53.1301023, 2), '53.13');
  assert.equal(formatTriangleNumber(90, 2), '90');
  assert.equal(formatTriangleNumber(6, 4), '6');
  assert.equal(formatTriangleNumber(2.4, 4), '2.4');
  assert.equal(formatTriangleNumber(-0, 4), '0');
});

test('rejects decimal sides that are flat only because of rounding', () => {
  // 0.1 + 0.2 is slightly more than 0.3 in binary floating point, but these sides are flat.
  assert.equal(solveTriangle('sss', 0.1, 0.2, 0.3), null);
  assert.equal(solveTriangle('sss', 1.1, 2.2, 3.3), null);
  assert.equal(solveTriangle('sss', 0.1, 16.3, 16.4), null);

  const decimalRight = solveTriangle('sss', 0.3, 0.4, 0.5);
  assert.ok(decimalRight !== null);
  assertClose(decimalRight.area, 0.06);
  assertClose(decimalRight.circumradius, 0.25);
  assert.equal(decimalRight.typeByAngles, 'right');
});

test('solves needle triangles that are valid but nearly degenerate', () => {
  const sss = solveTriangle('sss', MAX_SIDE, MAX_SIDE, 0.001);
  assert.ok(sss !== null);
  assertClose(sss.area, 5000, 1e-6);
  assert.ok(sss.angleC > 0 && sss.angleC < 1e-6);
  assertClose(sss.angleA + sss.angleB + sss.angleC, 180);

  const sas = solveTriangle('sas', 5, 1e-7, 5);
  assert.ok(sas !== null);
  assertClose(sas.c, 5 * 1e-7 * (Math.PI / 180), 1e-15);
  assertClose(sas.angleA + sas.angleB + sas.angleC, 180);
});

test('classifies sides relative to their size', () => {
  assert.equal(solveTriangle('sss', 2e-7, 3e-7, 4e-7)?.typeBySides, 'scalene');
  assert.equal(solveTriangle('sss', 3e-7, 3e-7, 3e-7)?.typeBySides, 'equilateral');
  assert.equal(solveTriangle('sss', 5, 5, 5.000001)?.typeBySides, 'isosceles');
});

test('flat decimal sides are reported as a triangle inequality failure', () => {
  assert.equal(breaksTriangleInequality(3, 4, 5), false);
  assert.equal(breaksTriangleInequality(0.3, 0.4, 0.5), false);
  assert.equal(breaksTriangleInequality(1, 2, 3), true);
  assert.equal(breaksTriangleInequality(1, 2, 10), true);
  assert.equal(breaksTriangleInequality(0.1, 0.2, 0.3), true);
  assert.equal(breaksTriangleInequality(3.3, 1.1, 2.2), true);
});

test('small results keep four significant digits', () => {
  assert.equal(formatTriangleNumber(0.00015, 4), '0.00015');
  assert.equal(formatTriangleNumber(0.001234, 2), '0.001234');
  assert.equal(formatTriangleNumber(0.99999, 2), '1');
  assert.equal(formatTriangleNumber(2.00015, 2), '2');
  assert.equal(formatTriangleNumber(0.00009, 4), '9.0000e-5');
  assert.equal(formatTriangleNumber(0, 4), '0');
});

test('every locale keeps titles within 60 and descriptions within 155 characters', () => {
  const dir = new URL('../src/apps/triangle-solver/locales/', import.meta.url);
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const { title, description } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(
      title.length > 0 && title.length <= 60,
      file + ' title has ' + title.length + ' characters',
    );
    assert.ok(
      description.length > 0 && description.length <= 155,
      file + ' description has ' + description.length + ' characters',
    );
  }
});
