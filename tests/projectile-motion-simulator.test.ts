import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  buildProjectileSummary,
  calculateProjectile,
  computeOptimalAngleDeg,
  formatConvertedInputValue,
  DEFAULT_PROJECTILE_INPUT,
  getGravityForPreset,
  GRAVITY_PRESETS_METRIC,
  mapTrajectoryToSvg,
  METERS_PER_FOOT,
} from '../src/apps/projectile-motion-simulator/projectile.ts';

function assertClose(actual: number, expected: number, tolerance = 1e-4, message?: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${message ? message + ': ' : ''}expected ${expected} ± ${tolerance}, got ${actual}`,
  );
}

test('default worked example (20 m/s, 45°, h0 = 0 m, Earth gravity)', () => {
  const calc = calculateProjectile(DEFAULT_PROJECTILE_INPUT);
  assert.equal(calc.ok, true);
  if (!calc.ok) return;

  const { result } = calc;
  assertClose(result.vx0, 14.1421356, 1e-5, 'vx0');
  assertClose(result.vy0, 14.1421356, 1e-5, 'vy0');
  assertClose(result.timeToApex, 1.4420965, 1e-5, 'timeToApex');
  assertClose(result.maxHeight, 10.1971621, 1e-5, 'maxHeight');
  assertClose(result.totalFlightTime, 2.884193, 1e-5, 'totalFlightTime');
  assertClose(result.horizontalRange, 40.7886485, 1e-5, 'horizontalRange');
  assertClose(result.impactSpeed, 20, 1e-5, 'impactSpeed');
  assertClose(result.impactAngleDeg, -45, 1e-5, 'impactAngleDeg');
  assertClose(result.optimalAngleDeg, 45, 1e-5, 'optimalAngleDeg');
  assertClose(result.maxPossibleRange, result.horizontalRange, 1e-5, 'maxPossibleRange');

  // Verify rounded display values cited in worked example
  assert.equal(result.vx0.toFixed(2), '14.14');
  assert.equal(result.vy0.toFixed(2), '14.14');
  assert.equal(result.timeToApex.toFixed(2), '1.44');
  assert.equal(result.maxHeight.toFixed(2), '10.20');
  assert.equal(result.totalFlightTime.toFixed(2), '2.88');
  assert.equal(result.horizontalRange.toFixed(2), '40.79');
  assert.equal(result.impactSpeed.toFixed(2), '20.00');
  assert.equal(result.impactAngleDeg.toFixed(2), '-45.00');
  assert.equal(result.optimalAngleDeg.toFixed(2), '45.00');
});

test('trajectory sampling endpoint matches exact horizontal range and ground level', () => {
  const calc = calculateProjectile({
    units: 'metric',
    v0: 32,
    angleDeg: 37,
    h0: 12.5,
    gravity: GRAVITY_PRESETS_METRIC.earth,
    gravityPreset: 'earth',
  });
  assert.equal(calc.ok, true);
  if (!calc.ok) return;

  const { points, horizontalRange, totalFlightTime, impactSpeed, h0 } = calc.result;
  assert.equal(points.length, 61);
  assert.equal(points[0].x, 0);
  assert.equal(points[0].y, h0);
  assertClose(points[points.length - 1].t, totalFlightTime, 1e-9, 'end time');
  assertClose(points[points.length - 1].x, horizontalRange, 1e-9, 'end x');
  assert.equal(points[points.length - 1].y, 0, 'end y should be exactly ground level');
  assertClose(points[points.length - 1].speed, impactSpeed, 1e-9, 'end speed');
});

test('elevated launch (h0 > 0) lowers optimal angle below 45° and increases impact speed', () => {
  const v0 = 20;
  const h0 = 25;
  const g = GRAVITY_PRESETS_METRIC.earth;
  const opt = computeOptimalAngleDeg(v0, h0, g);
  assert.ok(opt > 0 && opt < 45, `expected optimal angle < 45°, got ${opt}`);

  const atOpt = calculateProjectile({
    units: 'metric',
    v0,
    angleDeg: opt,
    h0,
    gravity: g,
    gravityPreset: 'earth',
  });
  const at45 = calculateProjectile({
    units: 'metric',
    v0,
    angleDeg: 45,
    h0,
    gravity: g,
    gravityPreset: 'earth',
  });
  assert.equal(atOpt.ok, true);
  assert.equal(at45.ok, true);
  if (!atOpt.ok || !at45.ok) return;

  assert.ok(
    atOpt.result.horizontalRange > at45.result.horizontalRange,
    'optimal angle range must exceed 45° range when h0 > 0',
  );
  // Conservation of energy: v_impact = sqrt(v0^2 + 2*g*h0)
  assertClose(atOpt.result.impactSpeed, Math.sqrt(v0 * v0 + 2 * g * h0), 1e-6, 'energy conservation');
  assert.ok(atOpt.result.timeToApex < atOpt.result.totalFlightTime / 2, 'apex occurs before mid-flight');
});

test('vertical launch (90°) yields zero horizontal range and symmetric flight', () => {
  const calc = calculateProjectile({
    units: 'metric',
    v0: 25,
    angleDeg: 90,
    h0: 0,
    gravity: 10,
    gravityPreset: 'custom',
  });
  assert.equal(calc.ok, true);
  if (!calc.ok) return;

  const { result } = calc;
  assert.equal(result.vx0, 0);
  assertClose(result.vy0, 25, 1e-9);
  assertClose(result.timeToApex, 2.5, 1e-9);
  assertClose(result.totalFlightTime, 5.0, 1e-9);
  assertClose(result.maxHeight, 31.25, 1e-9);
  assert.equal(result.horizontalRange, 0);
  assert.equal(result.impactAngleDeg, -90);

  const svg = mapTrajectoryToSvg(result, { showReference45: false });
  assert.ok(Number.isFinite(svg.xMax) && svg.xMax > 0);
  assert.ok(Number.isFinite(svg.yMax) && svg.yMax >= 31.25);
  assert.ok(!svg.pathD.includes('NaN'));
});

test('horizontal launch (0°) from ground and from elevation', () => {
  const ground = calculateProjectile({
    units: 'metric',
    v0: 15,
    angleDeg: 0,
    h0: 0,
    gravity: 9.80665,
    gravityPreset: 'earth',
  });
  assert.equal(ground.ok, true);
  if (!ground.ok) return;
  assert.equal(ground.result.vy0, 0);
  assert.equal(ground.result.totalFlightTime, 0);
  assert.equal(ground.result.horizontalRange, 0);
  assert.equal(ground.result.maxHeight, 0);
  const groundSvg = mapTrajectoryToSvg(ground.result);
  assert.ok(!groundSvg.pathD.includes('NaN'));

  const elevated = calculateProjectile({
    units: 'metric',
    v0: 15,
    angleDeg: 0,
    h0: 20,
    gravity: 10,
    gravityPreset: 'custom',
  });
  assert.equal(elevated.ok, true);
  if (!elevated.ok) return;
  assertClose(elevated.result.totalFlightTime, 2, 1e-9, 't = sqrt(2h/g)');
  assertClose(elevated.result.horizontalRange, 30, 1e-9, 'x = v0*t');
  assertClose(elevated.result.maxHeight, 20, 1e-9, 'max height equals h0');
  assert.equal(elevated.result.timeToApex, 0);
});

test('Moon and Mars gravity presets produce expected inverse scaling of range', () => {
  const earth = calculateProjectile(DEFAULT_PROJECTILE_INPUT);
  const moon = calculateProjectile({
    ...DEFAULT_PROJECTILE_INPUT,
    gravity: GRAVITY_PRESETS_METRIC.moon,
    gravityPreset: 'moon',
  });
  const mars = calculateProjectile({
    ...DEFAULT_PROJECTILE_INPUT,
    gravity: GRAVITY_PRESETS_METRIC.mars,
    gravityPreset: 'mars',
  });
  assert.equal(earth.ok && moon.ok && mars.ok, true);
  if (!earth.ok || !moon.ok || !mars.ok) return;

  assertClose(
    moon.result.horizontalRange / earth.result.horizontalRange,
    GRAVITY_PRESETS_METRIC.earth / GRAVITY_PRESETS_METRIC.moon,
    1e-6,
  );
  assertClose(
    mars.result.horizontalRange / earth.result.horizontalRange,
    GRAVITY_PRESETS_METRIC.earth / GRAVITY_PRESETS_METRIC.mars,
    1e-6,
  );
  assert.ok(moon.result.horizontalRange > mars.result.horizontalRange);
  assert.ok(mars.result.horizontalRange > earth.result.horizontalRange);
});

test('imperial units convert consistently with metric physical trajectory', () => {
  const metric = calculateProjectile(DEFAULT_PROJECTILE_INPUT);
  const imperial = calculateProjectile({
    units: 'imperial',
    v0: 20 / METERS_PER_FOOT,
    angleDeg: 45,
    h0: 0,
    gravity: getGravityForPreset('earth', 'imperial'),
    gravityPreset: 'earth',
  });
  assert.equal(metric.ok && imperial.ok, true);
  if (!metric.ok || !imperial.ok) return;

  assertClose(imperial.result.totalFlightTime, metric.result.totalFlightTime, 1e-6);
  assertClose(imperial.result.horizontalRange * METERS_PER_FOOT, metric.result.horizontalRange, 1e-6);
  assertClose(imperial.result.maxHeight * METERS_PER_FOOT, metric.result.maxHeight, 1e-6);
  assertClose(getGravityForPreset('earth', 'imperial'), 32.174048556, 1e-5);
});

test('validation rejects invalid speed, angle, height, and gravity', () => {
  const invalidSpeedZero = calculateProjectile({ ...DEFAULT_PROJECTILE_INPUT, v0: 0 });
  assert.deepEqual(invalidSpeedZero, { ok: false, error: 'invalidSpeed' });

  const invalidSpeedHuge = calculateProjectile({ ...DEFAULT_PROJECTILE_INPUT, v0: 200_000 });
  assert.deepEqual(invalidSpeedHuge, { ok: false, error: 'invalidSpeed' });

  const invalidSpeedNaN = calculateProjectile({ ...DEFAULT_PROJECTILE_INPUT, v0: Number.NaN });
  assert.deepEqual(invalidSpeedNaN, { ok: false, error: 'invalidSpeed' });

  const invalidAngleLow = calculateProjectile({ ...DEFAULT_PROJECTILE_INPUT, angleDeg: -1 });
  assert.deepEqual(invalidAngleLow, { ok: false, error: 'invalidAngle' });

  const invalidAngleHigh = calculateProjectile({ ...DEFAULT_PROJECTILE_INPUT, angleDeg: 91 });
  assert.deepEqual(invalidAngleHigh, { ok: false, error: 'invalidAngle' });

  const invalidHeight = calculateProjectile({ ...DEFAULT_PROJECTILE_INPUT, h0: -0.1 });
  assert.deepEqual(invalidHeight, { ok: false, error: 'invalidHeight' });

  const invalidGravityZero = calculateProjectile({ ...DEFAULT_PROJECTILE_INPUT, gravity: 0 });
  assert.deepEqual(invalidGravityZero, { ok: false, error: 'invalidGravity' });

  const invalidGravityHigh = calculateProjectile({ ...DEFAULT_PROJECTILE_INPUT, gravity: 5000 });
  assert.deepEqual(invalidGravityHigh, { ok: false, error: 'invalidGravity' });
});

test('comparison table, checkpoints, SVG layout, and text summary are consistent', () => {
  const calc = calculateProjectile({ ...DEFAULT_PROJECTILE_INPUT, angleDeg: 35 });
  assert.equal(calc.ok, true);
  if (!calc.ok) return;

  const { result } = calc;
  // 30°, 35° (current), 45° (optimal), 60°
  assert.equal(result.comparisons.length, 4);
  assert.deepEqual(
    result.comparisons.map((r) => r.angleDeg),
    [30, 35, 45, 60],
  );
  assert.equal(result.comparisons[1].isCurrent, true);
  assert.equal(result.comparisons[2].isOptimal, true);
  // Complementary angles 30° and 60° have equal range when h0 = 0
  assertClose(result.comparisons[0].horizontalRange, result.comparisons[3].horizontalRange, 1e-6);

  assert.equal(result.checkpoints.length, 5);
  assert.equal(result.checkpoints[0].key, 'start');
  assert.equal(result.checkpoints[2].key, 'apex');
  assert.equal(result.checkpoints[4].key, 'landing');

  const svg = mapTrajectoryToSvg(result, { showReference45: true });
  assert.ok(svg.pathD.startsWith('M '));
  assert.ok(svg.referencePathD.startsWith('M '));
  assert.ok(svg.xTicks.length >= 2);
  assert.ok(svg.yTicks.length >= 2);
  assert.ok(svg.apexPoint.y < svg.groundY);

  const summary = buildProjectileSummary(result, {
    title: 'Summary',
    speed: 'Speed',
    angle: 'Angle',
    initialHeight: 'Height',
    gravity: 'Gravity',
    range: 'Range',
    maxHeight: 'Max height',
    flightTime: 'Flight time',
    timeToApex: 'Time to apex',
    vx0: 'vx0',
    vy0: 'vy0',
    impactSpeed: 'Impact speed',
    impactAngle: 'Impact angle',
    optimalAngle: 'Optimal angle',
    speedUnit: 'm/s',
    lengthUnit: 'm',
    gravityUnit: 'm/s²',
    secUnit: 's',
    degUnit: '°',
  });
  assert.ok(summary.includes('Summary'));
  assert.ok(summary.includes('m/s²'));
});

test('unit switching keeps small inputs valid and returns the same values for these samples', () => {
  // Two-decimal rounding turned 0.001 m/s into "0", which then failed validation.
  assert.equal(formatConvertedInputValue(0.001, 'metric', 'imperial'), '0.00328084');
  assert.equal(formatConvertedInputValue(20, 'metric', 'imperial'), '65.6168');
  for (const value of [0.001, 1.234, 20, 12345.6]) {
    const imperial = Number(formatConvertedInputValue(value, 'metric', 'imperial'));
    assert.equal(formatConvertedInputValue(imperial, 'imperial', 'metric'), String(value));
  }
  assert.equal(formatConvertedInputValue(0, 'metric', 'imperial'), '0');
  assert.equal(formatConvertedInputValue(Number.NaN, 'metric', 'imperial'), '');
});

test('the form marks the invalid field and names both result tables', () => {
  const app = readFileSync(
    new URL('../src/apps/projectile-motion-simulator/App.tsx', import.meta.url),
    'utf8',
  );
  for (const code of ['invalidSpeed', 'invalidAngle', 'invalidHeight', 'invalidGravity']) {
    assert.ok(app.includes(`aria-invalid={errorCode === '${code}'}`), `${code} field is not marked`);
  }
  assert.ok(app.includes('<table aria-label={ui.checkpointsTitle}>'));
  assert.ok(app.includes('<table aria-label={ui.comparisonTitle}>'));
});

test('a very short flight still maps to finite chart coordinates and ticks', () => {
  // Rounding the axis to 8 decimals turned it into 0, so every coordinate became NaN.
  const calc = calculateProjectile({ ...DEFAULT_PROJECTILE_INPUT, v0: 0.0001 });
  assert.equal(calc.ok, true);
  if (!calc.ok) return;

  const svg = mapTrajectoryToSvg(calc.result, { showReference45: true });
  assert.ok(svg.xMax > 0 && svg.yMax > 0);
  assert.doesNotMatch(`${svg.pathD} ${svg.referencePathD}`, /NaN|Infinity/);
  for (const tick of [...svg.xTicks, ...svg.yTicks]) assert.ok(Number.isFinite(tick.pos));
  assert.equal(new Set(svg.xTicks.map((tick) => tick.value)).size, svg.xTicks.length);
});

test('the plot label states the results and only the headline results are live', () => {
  const app = readFileSync(
    new URL('../src/apps/projectile-motion-simulator/App.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(app.includes('aria-label={chartLabel}'));
  for (const key of ['rangeLabel', 'maxHeightLabel', 'flightTimeLabel']) {
    assert.ok(app.includes('`${ui.' + key + '}: ${fmt2('), `${key} is missing from the plot label`);
  }
  assert.equal(app.split('aria-live=').length, 2);
  const live = app.slice(app.indexOf('aria-live='), app.indexOf('{svgLayout && ('));
  assert.ok(live.includes('ui.rangeLabel'));
  assert.ok(!live.includes('<table'));
});
