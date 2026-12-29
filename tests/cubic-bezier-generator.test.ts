import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import {
  DEFAULT_DURATION_MS,
  DEFAULT_POINTS,
  PRESETS,
  evaluateBezierSafe,
  evaluateBezierY,
  formatBezierFunction,
  formatCssSnippets,
  handleValueText,
  matchPreset,
  nudgeHandle,
  previewTrack,
  reverseBezier,
  sampleCurve,
  validateBezier,
  validateDuration,
} from '../src/apps/cubic-bezier-generator/bezier.ts';

function approxEqual(actual: number, expected: number, tolerance = 1e-3, label?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label ? label + ': ' : ''}expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

describe('cubic-bezier-generator pure logic', () => {
  it('evaluates linear curve with y === x across [0, 1]', () => {
    for (const x of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
      const y = evaluateBezierY(x, 0, 0, 1, 1);
      approxEqual(y, x, 1e-6, `linear(${x})`);
    }
  });

  it('pins ease curve endpoints at 0 -> 0 and 1 -> 1', () => {
    const { x1, y1, x2, y2 } = DEFAULT_POINTS;
    assert.equal(x1, 0.25);
    assert.equal(y1, 0.1);
    assert.equal(x2, 0.25);
    assert.equal(y2, 1);
    assert.equal(evaluateBezierY(0, x1, y1, x2, y2), 0);
    assert.equal(evaluateBezierY(1, x1, y1, x2, y2), 1);
    // Clamps outside [0, 1]
    assert.equal(evaluateBezierY(-0.2, x1, y1, x2, y2), 0);
    assert.equal(evaluateBezierY(1.3, x1, y1, x2, y2), 1);
    // Ease starts steeper than linear around midpoint
    assert.ok(evaluateBezierY(0.5, x1, y1, x2, y2) > 0.75);
  });

  it('verifies worked example Ease Out Back overshoot values', () => {
    const easeOutBack = PRESETS.find((p) => p.id === 'ease-out-back');
    assert.ok(easeOutBack, 'ease-out-back preset must exist');
    const p = easeOutBack.points;

    approxEqual(evaluateBezierY(0.5, p.x1, p.y1, p.x2, p.y2), 1.0874, 1e-3, 'y(0.5)');
    approxEqual(evaluateBezierY(0.75, p.x1, p.y1, p.x2, p.y2), 1.0596, 1e-3, 'y(0.75)');

    const sampleRes = sampleCurve(p, 60);
    if (!sampleRes.ok) assert.fail(sampleRes.error);
    assert.equal(sampleRes.value.hasOvershootHigh, true);
    assert.equal(sampleRes.value.hasOvershootLow, false);
    assert.equal(sampleRes.value.hasOvershoot, true);
    approxEqual(sampleRes.value.maxY, 1.098, 1e-3, 'maxY');
    assert.equal(sampleRes.value.minY, 0);

    const revRes = reverseBezier(p);
    if (!revRes.ok) assert.fail(revRes.error);
    assert.deepEqual(revRes.value, { x1: 0.36, y1: 0, x2: 0.66, y2: -0.56 });
  });

  it('keeps the numbers in the English example equal to what the code computes', () => {
    const url = new URL('../src/apps/cubic-bezier-generator/locales/en.json', import.meta.url);
    const { example } = JSON.parse(fs.readFileSync(url, 'utf8')) as { example: string };
    const points = PRESETS.find((preset) => preset.id === 'ease-out-back')!.points;
    const sample = sampleCurve(points);
    const reversed = reverseBezier(points);
    const forward = formatBezierFunction(points);
    if (!sample.ok || !reversed.ok || !forward.ok) assert.fail('preset must be valid');
    const backward = formatBezierFunction(reversed.value);
    if (!backward.ok) assert.fail(backward.error);
    const halfway = evaluateBezierY(0.5, points.x1, points.y1, points.x2, points.y2);
    const overshoot = ((sample.value.maxY - 1) * 100).toFixed(1);
    for (const fact of [
      forward.value,
      `y reaches ${halfway.toFixed(4)}`,
      `peaks at ${sample.value.maxY}`,
      `(${overshoot}% overshoot`,
      backward.value,
    ]) {
      assert.ok(example.includes(fact), fact);
    }
  });

  it('scales the motion preview so overshoot stays inside the track', () => {
    assert.deepEqual(previewTrack(0, 1), { start: 0, span: 1 });
    for (const points of [
      { x1: 0.34, y1: 1.6, x2: 0.64, y2: 1.6 },
      { x1: 0.6, y1: -0.6, x2: 0.75, y2: 0.1 },
      { x1: 0.3, y1: -0.6, x2: 0.7, y2: 1.6 },
    ]) {
      const sample = sampleCurve(points);
      if (!sample.ok) assert.fail(sample.error);
      const { minY, maxY } = sample.value;
      const { start, span } = previewTrack(minY, maxY);
      for (const y of [0, 1, minY, maxY]) {
        const position = start + y * span;
        assert.ok(position >= -1e-9 && position <= 1 + 1e-9, `${y} at ${position}`);
      }
    }
  });

  it('reports overshoot only when the printed min or max Y leaves 0 to 1', () => {
    for (const [y1, y2, expected, extreme] of [
      [-0.02, 0.57, false, 0],
      [0.43, 1.02, false, 1],
      [-0.05, 0.57, true, -0.003],
      [0.43, 1.05, true, 1.003],
    ] as const) {
      const res = sampleCurve({ x1: 0.5, y1, x2: 0.5, y2 });
      if (!res.ok) assert.fail(res.error);
      const low = y1 < 0;
      assert.equal(low ? res.value.minY : res.value.maxY, extreme, `${y1}, ${y2}`);
      assert.equal(res.value.hasOvershoot, expected, `${y1}, ${y2}`);
    }
  });

  it('calls x = 0.5 the halfway time in the English example', () => {
    const url = new URL('../src/apps/cubic-bezier-generator/locales/en.json', import.meta.url);
    const { example } = JSON.parse(fs.readFileSync(url, 'utf8')) as { example: string };
    assert.ok(example.includes('Halfway through the duration (x = 0.5)'), example);
  });

  it('detects undershoot when y control point is negative', () => {
    const res = sampleCurve({ x1: 0.6, y1: -0.45, x2: 0.75, y2: 0.1 }, 60);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.hasOvershootLow, true);
    assert.equal(res.value.hasOvershoot, true);
    assert.ok(res.value.minY < 0);
  });

  it('satisfies reverse curve involution: reverse(reverse(p)) === p', () => {
    for (const preset of PRESETS) {
      const r1 = reverseBezier(preset.points);
      if (!r1.ok) assert.fail(r1.error);
      const r2 = reverseBezier(r1.value);
      if (!r2.ok) assert.fail(r2.error);
      approxEqual(r2.value.x1, preset.points.x1, 1e-4, `${preset.id}.x1`);
      approxEqual(r2.value.y1, preset.points.y1, 1e-4, `${preset.id}.y1`);
      approxEqual(r2.value.x2, preset.points.x2, 1e-4, `${preset.id}.x2`);
      approxEqual(r2.value.y2, preset.points.y2, 1e-4, `${preset.id}.y2`);
    }
  });

  it('validates and matches all 9 built-in presets', () => {
    assert.equal(PRESETS.length, 9);
    const ids = new Set(PRESETS.map((p) => p.id));
    for (const expected of [
      'ease',
      'ease-in',
      'ease-out',
      'ease-in-out',
      'linear',
      'ease-out-back',
      'snappy-ui',
      'smooth-decel',
      'material-standard',
    ]) {
      assert.ok(ids.has(expected as (typeof PRESETS)[number]['id']), `missing preset ${expected}`);
    }

    for (const preset of PRESETS) {
      const validated = validateBezier(preset.points);
      if (!validated.ok) assert.fail(validated.error);
      const matched = matchPreset(preset.points);
      assert.ok(matched, `preset ${preset.id} should match`);
      assert.equal(matched.id, preset.id);
      const sample = sampleCurve(preset.points);
      if (!sample.ok) assert.fail(sample.error);
      assert.equal(sample.value.points[0].x, 0);
      assert.equal(sample.value.points[0].y, 0);
      assert.equal(sample.value.points[sample.value.points.length - 1].x, 1);
      assert.equal(sample.value.points[sample.value.points.length - 1].y, 1);
    }
  });

  it('formats CSS cubic-bezier function and declarations accurately', () => {
    const fnRes = formatBezierFunction(DEFAULT_POINTS);
    if (!fnRes.ok) assert.fail(fnRes.error);
    assert.equal(fnRes.value, 'cubic-bezier(0.25, 0.1, 0.25, 1)');

    const cssRes = formatCssSnippets(DEFAULT_POINTS, DEFAULT_DURATION_MS);
    if (!cssRes.ok) assert.fail(cssRes.error);
    assert.equal(
      cssRes.value.timingDeclaration,
      'transition-timing-function: cubic-bezier(0.25, 0.1, 0.25, 1);',
    );
    assert.equal(
      cssRes.value.transitionDeclaration,
      'transition: transform 600ms cubic-bezier(0.25, 0.1, 0.25, 1);',
    );
    assert.equal(cssRes.value.matchedKeyword, 'ease');
  });

  it('rejects out-of-range x, y, duration, and non-finite numbers', () => {
    const badXLow = validateBezier({ x1: -0.01, y1: 0, x2: 1, y2: 1 });
    assert.equal(badXLow.ok, false);
    if (!badXLow.ok) assert.equal(badXLow.error, 'X_OUT_OF_RANGE');

    const badXHigh = evaluateBezierSafe(0.5, { x1: 0.2, y1: 0, x2: 1.05, y2: 1 });
    assert.equal(badXHigh.ok, false);
    if (!badXHigh.ok) assert.equal(badXHigh.error, 'X_OUT_OF_RANGE');

    const badYHigh = sampleCurve({ x1: 0.2, y1: 1.7, x2: 0.8, y2: 1 });
    assert.equal(badYHigh.ok, false);
    if (!badYHigh.ok) assert.equal(badYHigh.error, 'Y_OUT_OF_RANGE');

    const badYLow = sampleCurve({ x1: 0.2, y1: -0.61, x2: 0.8, y2: 1 });
    assert.equal(badYLow.ok, false);
    if (!badYLow.ok) assert.equal(badYLow.error, 'Y_OUT_OF_RANGE');

    const nanRes = validateBezier({ x1: Number.NaN, y1: 0, x2: 0.5, y2: 1 });
    assert.equal(nanRes.ok, false);
    if (!nanRes.ok) assert.equal(nanRes.error, 'INVALID_NUMBER');

    const badDurLow = validateDuration(100);
    assert.equal(badDurLow.ok, false);
    if (!badDurLow.ok) assert.equal(badDurLow.error, 'DURATION_OUT_OF_RANGE');

    const badDurHigh = formatCssSnippets(DEFAULT_POINTS, 2500);
    assert.equal(badDurHigh.ok, false);
    if (!badDurHigh.ok) assert.equal(badDurHigh.error, 'DURATION_OUT_OF_RANGE');
  });

  it('nudges one handle with arrow keys and stops at the bounds', () => {
    const start = { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 };
    assert.deepEqual(nudgeHandle(start, 'p1', { key: 'ArrowRight' }), { ...start, x1: 0.26 });
    assert.deepEqual(nudgeHandle(start, 'p2', { key: 'ArrowDown', shiftKey: true }), {
      ...start,
      y2: 0.9,
    });
    const edge = { x1: 0, y1: -0.6, x2: 1, y2: 1.6 };
    assert.deepEqual(nudgeHandle(edge, 'p1', { key: 'ArrowLeft' }), edge);
    assert.deepEqual(nudgeHandle(edge, 'p2', { key: 'ArrowUp', shiftKey: true }), edge);
  });

  it('leaves other keys and browser shortcuts alone', () => {
    for (const event of [
      { key: 'Tab' },
      { key: 'toString' },
      { key: 'ArrowLeft', altKey: true },
      { key: 'ArrowRight', ctrlKey: true },
      { key: 'ArrowUp', metaKey: true },
    ]) {
      assert.equal(nudgeHandle(DEFAULT_POINTS, 'p1', event), null, JSON.stringify(event));
    }
  });

  it('names both coordinates in the handle value text', () => {
    assert.equal(
      handleValueText(0.34, -0.5, 'x1 (time)', 'y1 (progress)'),
      'x1 (time): 0.34, y1 (progress): -0.5',
    );
  });
});
