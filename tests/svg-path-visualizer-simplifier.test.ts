import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_TRANSFORM_OPTIONS,
  STARTER_PATHS,
  computeBBox,
  computePaddedViewBox,
  extractCommandSegmentD,
  formatCoord,
  normalizePathOrigin,
  parsePath,
  rdpSimplifyPoints,
  reversePath,
  scalePath,
  serializeCommands,
  simplifyPolylineCommands,
  transformPath,
  translatePath,
} from '../src/apps/svg-path-visualizer-simplifier/svgPath.ts';

function assertClose(actual: number, expected: number, eps = 1e-4, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${msg ?? 'assertClose'}: expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

describe('SVG Path Parser', () => {
  it('parses compact arc flags like a5 5 0 0110 0', () => {
    const res = parsePath('M0 0a5 5 0 0110 0');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.value.commands.length, 2);
    const arc = res.value.commands[1];
    assert.equal(arc.type, 'A');
    assert.equal(arc.relative, true);
    assert.deepEqual(arc.args, [5, 5, 0, 0, 1, 10, 0]);
    assertClose(arc.end.x, 10);
    assertClose(arc.end.y, 0);
    assert.ok(arc.arcInfo);
    assertClose(arc.arcInfo.cx, 5);
    assertClose(arc.arcInfo.cy, 0);
    assertClose(arc.arcInfo.clampedRx, 5);
    assertClose(arc.arcInfo.clampedRy, 5);
  });

  it('splits negative-sign delimiters and adjacent decimals', () => {
    const res = parsePath('M10-20L-5.5.5-3-4.2.8-.6');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.value.commands.length, 4);
    assert.deepEqual(res.value.commands[0].end, { x: 10, y: -20 });
    assert.deepEqual(res.value.commands[1].end, { x: -5.5, y: 0.5 });
    assert.deepEqual(res.value.commands[2].end, { x: -3, y: -4.2 });
    assert.deepEqual(res.value.commands[3].end, { x: 0.8, y: -0.6 });
  });

  it('handles negative-sign delimiters with complete pairs', () => {
    const res = parsePath('M10-20l-5.5.5-3.2-4.8');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.value.commands.length, 3);
    assert.deepEqual(res.value.commands[0].end, { x: 10, y: -20 });
    assert.equal(res.value.commands[1].code, 'l');
    assertClose(res.value.commands[1].args[0], -5.5);
    assertClose(res.value.commands[1].args[1], 0.5);
    assertClose(res.value.commands[2].args[0], -3.2);
    assertClose(res.value.commands[2].args[1], -4.8);
    assertClose(res.value.commands[2].end.x, 1.3);
    assertClose(res.value.commands[2].end.y, -24.3);
  });

  it('parses scientific notation across commands', () => {
    const res = parsePath('M1.5e2 -2E+1 L 1.5e-2 2.5e1');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.value.commands.length, 2);
    assertClose(res.value.commands[0].end.x, 150);
    assertClose(res.value.commands[0].end.y, -20);
    assertClose(res.value.commands[1].end.x, 0.015);
    assertClose(res.value.commands[1].end.y, 25);
  });

  it('parses every SVG command type and implicit chained coords', () => {
    const d =
      'M 0 0 10 0 H 20 h 5 V 10 v 5 C 25 25 15 25 10 15 S 0 5 0 15 Q 5 25 10 20 T 20 20 A 5 5 0 0 1 30 20 Z';
    const res = parsePath(d);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const cmds = res.value.commands;
    assert.equal(cmds[0].type, 'M');
    assert.equal(cmds[1].type, 'L'); // implicit L after M
    assert.equal(cmds[2].type, 'H');
    assert.equal(cmds[3].type, 'H');
    assert.equal(cmds[4].type, 'V');
    assert.equal(cmds[5].type, 'V');
    assert.equal(cmds[6].type, 'C');
    assert.equal(cmds[7].type, 'S');
    assert.equal(cmds[8].type, 'Q');
    assert.equal(cmds[9].type, 'T');
    assert.equal(cmds[10].type, 'A');
    assert.equal(cmds[11].type, 'Z');

    // Reflected S control point: 2 * (10,15) - (15,25) = (5, 5)
    assertClose(cmds[7].controlPoints[0].x, 5);
    assertClose(cmds[7].controlPoints[0].y, 5);

    // Reflected T control point: 2 * (10,20) - (5,25) = (15, 15)
    assertClose(cmds[9].controlPoints[0].x, 15);
    assertClose(cmds[9].controlPoints[0].y, 15);

    assert.equal(res.value.closedCount, 1);
    assert.equal(res.value.hasArcs, true);
    assert.equal(res.value.hasCurves, true);
  });

  it('rejects empty, invalid command, missing M, bad arc flag, and missing args', () => {
    const empty = parsePath('   ');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error.code, 'EMPTY_INPUT');

    const badCmd = parsePath('M0 0 X10 10');
    assert.equal(badCmd.ok, false);
    if (!badCmd.ok) {
      assert.equal(badCmd.error.code, 'INVALID_COMMAND');
      assert.equal(badCmd.error.token, 'X');
    }

    const noMoveto = parsePath('L10 10');
    assert.equal(noMoveto.ok, false);
    if (!noMoveto.ok) assert.equal(noMoveto.error.code, 'MISSING_FIRST_MOVETO');

    const badFlag = parsePath('M0 0 A5 5 0 2 1 10 0');
    assert.equal(badFlag.ok, false);
    if (!badFlag.ok) assert.equal(badFlag.error.code, 'INVALID_ARC_FLAG');

    const missingArg = parsePath('M10');
    assert.equal(missingArg.ok, false);
    if (!missingArg.ok) assert.equal(missingArg.error.code, 'MISSING_ARGUMENTS');
  });

  it('parses all 5 starter paths cleanly', () => {
    assert.equal(STARTER_PATHS.length, 5);
    for (const starter of STARTER_PATHS) {
      const res = parsePath(starter.d);
      assert.equal(res.ok, true, `starter ${starter.id} should parse`);
    }
  });
});

describe('Bounding Box & Geometry', () => {
  it('computes exact bounding box for quadratic and cubic Bézier curves', () => {
    const q = parsePath('M0 0 Q50 100 100 0');
    assert.equal(q.ok, true);
    if (!q.ok) return;
    // Quadratic peak at t=0.5 is y = 0.5*100 = 50
    assertClose(q.value.bbox.minX, 0);
    assertClose(q.value.bbox.maxX, 100);
    assertClose(q.value.bbox.minY, 0);
    assertClose(q.value.bbox.maxY, 50);

    const c = parsePath('M0 0 C0 100 100 100 100 0');
    assert.equal(c.ok, true);
    if (!c.ok) return;
    // Cubic peak at t=0.5 is y = 0.75 * 100 = 75
    assertClose(c.value.bbox.maxY, 75);
  });

  it('computes exact bounding box for elliptical arcs', () => {
    const semi = parsePath('M0 10 A10 10 0 0 1 20 10');
    assert.equal(semi.ok, true);
    if (!semi.ok) return;
    assertClose(semi.value.bbox.minX, 0);
    assertClose(semi.value.bbox.maxX, 20);
    assertClose(semi.value.bbox.minY, 0);
    assertClose(semi.value.bbox.maxY, 10);

    const lowerSemi = parsePath('M0 10 A10 10 0 0 0 20 10');
    assert.equal(lowerSemi.ok, true);
    if (!lowerSemi.ok) return;
    assertClose(lowerSemi.value.bbox.minY, 10);
    assertClose(lowerSemi.value.bbox.maxY, 20);
  });

  it('computes padded viewBox with nice grid step', () => {
    const vb = computePaddedViewBox({ minX: 10, minY: 20, maxX: 110, maxY: 70, width: 100, height: 50 });
    assert.ok(vb.minX < 10);
    assert.ok(vb.minY < 20);
    assert.ok(vb.width > 100);
    assert.ok(vb.height > 50);
    assert.ok(vb.gridStep > 0);
  });
});

describe('Round-trip Conversion & Transformations', () => {
  it('round-trips absolute <-> relative with geometric fidelity', () => {
    for (const starter of STARTER_PATHS) {
      const parsed = parsePath(starter.d);
      assert.equal(parsed.ok, true);
      if (!parsed.ok) continue;

      const absStr = serializeCommands(parsed.value.commands, {
        mode: 'absolute',
        precision: 4,
        compact: true,
      });
      const relStr = serializeCommands(parsed.value.commands, {
        mode: 'relative',
        precision: 4,
        compact: true,
      });

      const repAbs = parsePath(absStr);
      const repRel = parsePath(relStr);
      assert.equal(repAbs.ok, true, `abs round-trip failed for ${starter.id}: ${absStr}`);
      assert.equal(repRel.ok, true, `rel round-trip failed for ${starter.id}: ${relStr}`);
      if (!repAbs.ok || !repRel.ok) continue;

      assertClose(repAbs.value.bbox.minX, repRel.value.bbox.minX, 1e-3);
      assertClose(repAbs.value.bbox.maxX, repRel.value.bbox.maxX, 1e-3);
      assertClose(repAbs.value.bbox.minY, repRel.value.bbox.minY, 1e-3);
      assertClose(repAbs.value.bbox.maxY, repRel.value.bbox.maxY, 1e-3);
      assertClose(repAbs.value.lengthApprox, parsed.value.lengthApprox, 0.05);
      assertClose(repRel.value.lengthApprox, parsed.value.lengthApprox, 0.05);
    }
  });

  it('translates, scales, and normalizes origin to (0, 0)', () => {
    const p = parsePath('M10 20 L30 50');
    assert.equal(p.ok, true);
    if (!p.ok) return;

    const translated = translatePath(p.value.commands, 5, -10);
    assert.deepEqual(translated[0].end, { x: 15, y: 10 });
    assert.deepEqual(translated[1].end, { x: 35, y: 40 });

    const scaled = scalePath(p.value.commands, 2, 0.5);
    assert.deepEqual(scaled[0].end, { x: 20, y: 10 });
    assert.deepEqual(scaled[1].end, { x: 60, y: 25 });

    const norm = normalizePathOrigin(p.value.commands);
    const normBox = computeBBox(norm);
    assertClose(normBox.minX, 0);
    assertClose(normBox.minY, 0);
    assertClose(normBox.width, 20);
    assertClose(normBox.height, 30);
  });

  it('scales elliptical arcs non-uniformly accurately', () => {
    const p = parsePath('M0 10 A10 10 0 0 1 20 10');
    assert.equal(p.ok, true);
    if (!p.ok) return;
    const scaled = scalePath(p.value.commands, 2, 3);
    const box = computeBBox(scaled);
    assertClose(box.minX, 0, 1e-3);
    assertClose(box.maxX, 40, 1e-3);
    assertClose(box.minY, 0, 1e-3);
    assertClose(box.maxY, 30, 1e-3);
  });

  it('reverses path direction and flips arc sweep flag', () => {
    const open = parsePath('M0 0 L10 0 A5 5 0 0 1 20 0');
    assert.equal(open.ok, true);
    if (!open.ok) return;
    const rev = reversePath(open.value.commands);
    assert.equal(rev[0].type, 'M');
    assertClose(rev[0].end.x, 20);
    assertClose(rev[0].end.y, 0);
    assert.equal(rev[1].type, 'A');
    assert.equal(rev[1].absArgs[4], 0); // flipped sweep flag from 1 -> 0
    assertClose(rev[1].end.x, 10);
    assert.equal(rev[2].type, 'L');
    assertClose(rev[2].end.x, 0);
  });

  it('simplifies collinear and near-collinear polyline segments via RDP', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 5, y: 0.2 },
      { x: 10, y: -0.1 },
      { x: 15, y: 0 },
      { x: 15, y: 10 },
    ];
    const simple = rdpSimplifyPoints(pts, 0.5);
    assert.deepEqual(simple, [
      { x: 0, y: 0 },
      { x: 15, y: 0 },
      { x: 15, y: 10 },
    ]);

    const parsed = parsePath('M0 0 L5 0.2 L10 -0.1 L15 0 L15 10');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const res = simplifyPolylineCommands(parsed.value.commands, 0.5);
    assert.equal(res.removedVertices, 2);
    assert.equal(res.commands.length, 3);
  });

  it('validates transform bounds and extracts standalone segment path', () => {
    const badScale = transformPath('M0 0 L10 10', { ...DEFAULT_TRANSFORM_OPTIONS, sx: 0 });
    assert.equal(badScale.ok, false);
    if (!badScale.ok) assert.equal(badScale.error.code, 'INVALID_SCALE');

    const badTol = transformPath('M0 0 L10 10', { ...DEFAULT_TRANSFORM_OPTIONS, rdpTolerance: 99 });
    assert.equal(badTol.ok, false);
    if (!badTol.ok) assert.equal(badTol.error.code, 'INVALID_TOLERANCE');

    const badPrec = transformPath('M0 0 L10 10', { ...DEFAULT_TRANSFORM_OPTIONS, precision: 8 });
    assert.equal(badPrec.ok, false);
    if (!badPrec.ok) assert.equal(badPrec.error.code, 'INVALID_PRECISION');

    const p = parsePath('M1 2 L5 6');
    assert.equal(p.ok, true);
    if (!p.ok) return;
    assert.equal(extractCommandSegmentD(p.value.commands[1]), 'M 1 2 L 5 6');
    assert.equal(formatCoord(0.5, 2, true), '.5');
    assert.equal(formatCoord(-0, 2, true), '0');
  });

  it('produces shortest output and accurate byte savings for Heart Bézier starter', () => {
    const heart = STARTER_PATHS[0];
    const res = transformPath(heart.d, {
      ...DEFAULT_TRANSFORM_OPTIONS,
      mode: 'shortest',
      compact: true,
      roundEnabled: true,
      precision: 2,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.ok(res.value.outputBytes < res.value.originalBytes);
    assert.equal(res.value.outputBytes, Math.min(res.value.absoluteD.length, res.value.relativeD.length));
  });
});
