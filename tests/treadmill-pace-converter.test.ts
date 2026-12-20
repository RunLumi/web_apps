import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MATRIX_INCLINES,
  WORKOUT_PRESETS,
  computeVo2,
  convertOutdoorToTreadmill,
  convertTreadmillToOutdoor,
  formatDuration,
  formatPace,
  kmhToMph,
  mphToKmh,
  parsePaceString,
  projectRaceTimes,
  resolveGait,
  solveSpeedFromVo2,
  speedToMpm,
  vo2ToKcalPerHour,
  vo2ToMets,
} from '../src/apps/treadmill-pace-converter/treadmill.ts';

function assertClose(actual: number, expected: number, epsilon = 1e-6, message?: string) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `${message ?? 'Expected close numbers'}: got ${actual}, expected ${expected} (diff ${Math.abs(actual - expected)})`,
  );
}

test('mph <-> km/h round-trip conversion', () => {
  for (const mph of [1.5, 3.0, 5.5, 6.5, 7.5, 10.2, 12.0]) {
    const kmh = mphToKmh(mph);
    assertClose(kmhToMph(kmh), mph, 1e-12, `round-trip for ${mph} mph`);
  }
  assertClose(mphToKmh(6.5), 10.460736, 1e-6);
});

test('ACSM running and walking VO2 equations exact math', () => {
  const vRun = speedToMpm(6.5, 'mph');
  // 0.2 * v + 0.9 * v * 0.05 + 3.5
  const expectedRun = 0.2 * vRun + 0.9 * vRun * 0.05 + 3.5;
  assertClose(computeVo2(vRun, 5, 'run'), expectedRun, 1e-10);
  assertClose(solveSpeedFromVo2(expectedRun, 5, 'run'), vRun, 1e-10);

  const vWalk = speedToMpm(3.0, 'mph');
  // 0.1 * v + 1.8 * v * 0.12 + 3.5
  const expectedWalk = 0.1 * vWalk + 1.8 * vWalk * 0.12 + 3.5;
  assertClose(computeVo2(vWalk, 12, 'walk'), expectedWalk, 1e-10);
  assertClose(solveSpeedFromVo2(expectedWalk, 12, 'walk'), vWalk, 1e-10);
});

test('auto gait resolution switches at 4.5 mph', () => {
  assert.equal(resolveGait('auto', 3.0), 'walk');
  assert.equal(resolveGait('auto', 4.49), 'walk');
  assert.equal(resolveGait('auto', 4.5), 'run');
  assert.equal(resolveGait('auto', 6.5), 'run');
  assert.equal(resolveGait('walk', 7.0), 'walk');
  assert.equal(resolveGait('run', 3.0), 'run');
});

test('worked example: 6.5 mph at 5% incline, 70 kg, 1% wind-drag benchmark ON', () => {
  const res = convertTreadmillToOutdoor({
    speed: 6.5,
    speedUnit: 'mph',
    inclinePct: 5,
    gait: 'auto',
    airResistance: true,
    weight: 70,
    weightUnit: 'kg',
  });
  assert.equal(res.ok, true);
  const r = res.value;

  assert.equal(r.effectiveGait, 'run');
  assertClose(r.vo2, 46.214672, 1e-4);
  assertClose(r.mets, 46.214672 / 3.5, 1e-4);
  assert.ok(r.kcalPerHour !== null);
  assertClose(r.kcalPerHour, 970.508112, 1e-2);
  assertClose(r.outdoor.speedMph, 7.619617, 1e-4);
  assertClose(r.outdoor.speedKmh, 12.262584, 1e-4);
  assert.equal(r.outdoor.paceMi, '7:52');
  assert.equal(r.outdoor.paceKm, '4:54');

  const fiveK = r.races.find((x) => x.id === '5k');
  const marathon = r.races.find((x) => x.id === 'marathon');
  assert.ok(fiveK && marathon);
  assert.equal(fiveK.time, '0:24:28');
  assert.equal(marathon.time, '3:26:27');
});

test('Jones & Doust 1% benchmark gives exact 1:1 equivalence at 1% incline', () => {
  const on = convertTreadmillToOutdoor({
    speed: 6.0,
    speedUnit: 'mph',
    inclinePct: 1,
    gait: 'run',
    airResistance: true,
    weight: 70,
    weightUnit: 'kg',
  });
  assert.equal(on.ok, true);
  assertClose(on.value.outdoor.speedMph, 6.0, 1e-9);
  assert.equal(on.value.outdoor.paceMi, '10:00');

  const off = convertTreadmillToOutdoor({
    speed: 6.0,
    speedUnit: 'mph',
    inclinePct: 1,
    gait: 'run',
    airResistance: false,
    weight: 70,
    weightUnit: 'kg',
  });
  assert.equal(off.ok, true);
  assert.ok(off.value.outdoor.speedMph > 6.0, 'without 1% wind-drag offset, 1% grade must be faster than 6.0 mph');
});

test('12-3-30 preset exact kcal, METs, and flat outdoor jog equivalent', () => {
  const preset = WORKOUT_PRESETS.find((p) => p.id === 'walk12330');
  assert.ok(preset);
  assert.equal(preset.speedMph, 3.0);
  assert.equal(preset.inclinePct, 12);
  assert.equal(preset.gait, 'walk');

  const res = convertTreadmillToOutdoor({
    speed: preset.speedMph,
    speedUnit: 'mph',
    inclinePct: preset.inclinePct,
    gait: 'auto',
    airResistance: true,
    weight: 70,
    weightUnit: 'kg',
  });
  assert.equal(res.ok, true);
  const r = res.value;
  assert.equal(r.effectiveGait, 'walk');
  assertClose(r.vo2, 28.9276352, 1e-4);
  assertClose(r.mets, 8.2650386, 1e-4);
  assert.ok(r.kcalPerHour !== null && r.kcalPer30Min !== null);
  assertClose(r.kcalPerHour, 607.48, 1e-2);
  assertClose(r.kcalPer30Min, 303.74, 1e-2);
  assert.ok(r.outdoorJogEquivalent !== null, 'should compute flat outdoor jog equivalent for steep walk');
  assertClose(r.outdoorJogEquivalent.speedMph, 4.5359, 1e-3);
  assert.equal(r.outdoorJogEquivalent.paceMi, '13:14');
});

test('steeper incline strictly increases VO2 and yields faster equivalent flat pace', () => {
  let prevVo2 = 0;
  let prevSpeed = 0;
  for (const grade of MATRIX_INCLINES) {
    const res = convertTreadmillToOutdoor({
      speed: 6.0,
      speedUnit: 'mph',
      inclinePct: grade,
      gait: 'run',
      airResistance: true,
      weight: 68,
      weightUnit: 'kg',
    });
    assert.equal(res.ok, true);
    assert.ok(res.value.vo2 > prevVo2, `VO2 should increase at ${grade}%`);
    assert.ok(res.value.outdoor.speedMph > prevSpeed, `equivalent speed should increase at ${grade}%`);
    prevVo2 = res.value.vo2;
    prevSpeed = res.value.outdoor.speedMph;
  }
});

test('outdoor to treadmill matrix covers exact grades and round-trips cleanly', () => {
  const targetPaceSec = 8 * 60; // 8:00 /mi = 7.5 mph
  const outRes = convertOutdoorToTreadmill({
    paceSec: targetPaceSec,
    speedUnit: 'mph',
    gait: 'run',
    airResistance: true,
    weight: 154,
    weightUnit: 'lb',
  });
  assert.equal(outRes.ok, true);
  assert.deepEqual(
    outRes.value.matrix.map((row) => row.inclinePct),
    [0, 1, 2, 3, 4, 5, 6, 8, 10, 12],
  );

  // At 1% grade with wind-drag offset ON, treadmill speed equals target outdoor speed (7.5 mph).
  const onePct = outRes.value.matrix.find((row) => row.inclinePct === 1);
  assert.ok(onePct);
  assertClose(onePct.speedMph, 7.5, 1e-6);

  // Pick 6% row and convert back to outdoor flat: must recover 7.5 mph (8:00 /mi).
  const sixPct = outRes.value.matrix.find((row) => row.inclinePct === 6);
  assert.ok(sixPct);
  const back = convertTreadmillToOutdoor({
    speed: sixPct.speedMph,
    speedUnit: 'mph',
    inclinePct: 6,
    gait: 'run',
    airResistance: true,
    weight: null,
    weightUnit: 'kg',
  });
  assert.equal(back.ok, true);
  assertClose(back.value.outdoor.speedMph, 7.5, 1e-6);
  assert.equal(back.value.kcalPerHour, null);
});

test('race split scaling and formatting helpers', () => {
  const races = projectRaceTimes(12); // 5:00 /km
  assert.equal(races.length, 4);
  const fiveK = races.find((r) => r.id === '5k');
  const tenK = races.find((r) => r.id === '10k');
  const half = races.find((r) => r.id === 'half');
  const marathon = races.find((r) => r.id === 'marathon');
  assert.equal(fiveK?.time, '0:25:00');
  assert.equal(tenK?.time, '0:50:00');
  assertClose(marathon!.seconds, half!.seconds * 2, 1e-9);

  assert.equal(parsePaceString('8:05'), 485);
  assert.equal(parsePaceString('05:00'), 300);
  assert.equal(parsePaceString('5:60'), null);
  assert.equal(parsePaceString('abc'), null);
  assert.equal(parsePaceString('0:00'), null);
  assert.equal(formatPace(480), '8:00');
  assert.equal(formatDuration(3661), '1:01:01');
  assertClose(vo2ToMets(35), 10, 1e-9);
  assertClose(vo2ToKcalPerHour(35, 70), 735, 1e-9);
});

test('invalid bounds return typed errors', () => {
  const badSpeedLow = convertTreadmillToOutdoor({
    speed: 0.2,
    speedUnit: 'mph',
    inclinePct: 1,
    gait: 'auto',
    airResistance: true,
    weight: 70,
    weightUnit: 'kg',
  });
  assert.deepEqual(badSpeedLow, { ok: false, error: 'speedRange' });

  const badSpeedHigh = convertTreadmillToOutdoor({
    speed: 30,
    speedUnit: 'kmh',
    inclinePct: 1,
    gait: 'auto',
    airResistance: true,
    weight: 70,
    weightUnit: 'kg',
  });
  assert.deepEqual(badSpeedHigh, { ok: false, error: 'speedRange' });

  const badIncline = convertTreadmillToOutdoor({
    speed: 6,
    speedUnit: 'mph',
    inclinePct: 25,
    gait: 'auto',
    airResistance: true,
    weight: 70,
    weightUnit: 'kg',
  });
  assert.deepEqual(badIncline, { ok: false, error: 'inclineRange' });

  const badWeight = convertTreadmillToOutdoor({
    speed: 6,
    speedUnit: 'mph',
    inclinePct: 1,
    gait: 'auto',
    airResistance: true,
    weight: 10,
    weightUnit: 'kg',
  });
  assert.deepEqual(badWeight, { ok: false, error: 'weightRange' });

  const badPace = convertOutdoorToTreadmill({
    paceSec: 60, // 60 mph > max 15 mph
    speedUnit: 'mph',
    gait: 'run',
    airResistance: true,
    weight: 70,
    weightUnit: 'kg',
  });
  assert.deepEqual(badPace, { ok: false, error: 'paceRange' });
});
