import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUILT_IN_GAME_IDS,
  calculateEdpi,
  classifySensitivity,
  convertSensitivity,
  decimalOptions,
  DEFAULT_EDPI_INPUT,
  ERROR_FIELD,
  fitsOnPad,
  GAME_YAW,
  MAX_DPI,
  MAX_SENSITIVITY,
  MAX_YAW,
  STANDARD_PAD_CM,
} from '../src/apps/edpi-sensitivity-calculator/edpi.ts';

function assertClose(actual: number, expected: number, epsilon = 1e-4, message?: string) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `${message ? message + ': ' : ''}expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

test('default Valorant worked example matches exact eDPI, cm/360, in/360, and CS2 sensitivity', () => {
  const res = calculateEdpi(DEFAULT_EDPI_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const { data } = res;
  assertClose(data.edpi, 280, 1e-9, 'eDPI');
  assertClose(data.targetEdpi, 280, 1e-9, 'target eDPI');
  assertClose(data.degPerCount, 0.0245, 1e-9, 'degPerCount');
  assertClose(data.countsPer360, 14693.877551, 1e-3, 'countsPer360');
  assertClose(data.inPer360, 18.367347, 1e-4, 'inPer360');
  assertClose(data.cmPer360, 46.653061, 1e-4, 'cmPer360');
  assertClose(data.cmPer180, 23.326531, 1e-4, 'cmPer180');
  assertClose(data.padRatio, 46.653061 / STANDARD_PAD_CM, 1e-4, 'padRatio');
  assert.equal(data.range, 'low');
  assert.equal(data.conversions.length, BUILT_IN_GAME_IDS.length);

  const valorantRow = data.conversions.find((r) => r.game === 'valorant');
  const cs2Row = data.conversions.find((r) => r.game === 'cs2');
  const apexRow = data.conversions.find((r) => r.game === 'apex');
  const ow2Row = data.conversions.find((r) => r.game === 'overwatch2');
  const r6Row = data.conversions.find((r) => r.game === 'r6');
  const fortniteRow = data.conversions.find((r) => r.game === 'fortnite');
  const codRow = data.conversions.find((r) => r.game === 'cod');
  const mcRow = data.conversions.find((r) => r.game === 'minecraft');

  assert.ok(valorantRow && cs2Row && apexRow && ow2Row && r6Row && fortniteRow && codRow && mcRow);
  assert.equal(valorantRow.isSource, true);
  assert.equal(cs2Row.isSource, false);
  assertClose(valorantRow.convertedSensitivity, 0.35, 1e-9);
  assertClose(cs2Row.convertedSensitivity, 1.113636, 1e-4, 'CS2 equivalent');
  assertClose(apexRow.convertedSensitivity, 1.113636, 1e-4, 'Apex equivalent');
  assertClose(ow2Row.convertedSensitivity, 3.712121, 1e-4, 'Overwatch 2 equivalent');
  assertClose(r6Row.convertedSensitivity, 4.276057, 1e-4, 'R6 Siege equivalent');
  assertClose(fortniteRow.convertedSensitivity, 4.410441, 1e-4, 'Fortnite equivalent');
  assertClose(codRow.convertedSensitivity, 3.712121, 1e-4, 'CoD equivalent');
  assertClose(mcRow.convertedSensitivity, 0.163333, 1e-4, 'Minecraft equivalent');
});

test('round-trip conversion Valorant -> CS2 -> Valorant preserves sensitivity and cm/360', () => {
  const step1 = calculateEdpi({
    game: 'valorant',
    sourceDpi: 800,
    sensitivity: 0.35,
    targetDpi: 800,
  });
  assert.equal(step1.ok, true);
  if (!step1.ok) return;

  const cs2Row = step1.data.conversions.find((r) => r.game === 'cs2');
  assert.ok(cs2Row);

  const step2 = calculateEdpi({
    game: 'cs2',
    sourceDpi: 800,
    sensitivity: cs2Row.convertedSensitivity,
    targetDpi: 800,
  });
  assert.equal(step2.ok, true);
  if (!step2.ok) return;

  const backToValorant = step2.data.conversions.find((r) => r.game === 'valorant');
  assert.ok(backToValorant);
  assertClose(backToValorant.convertedSensitivity, 0.35, 1e-9, 'round-trip sens');
  assertClose(step2.data.cmPer360, step1.data.cmPer360, 1e-9, 'round-trip cm/360');
});

test('doubling target DPI (800 -> 1600) halves converted sensitivity while keeping cm/360 identical', () => {
  const base = calculateEdpi({
    game: 'valorant',
    sourceDpi: 800,
    sensitivity: 0.35,
    targetDpi: 800,
  });
  const doubled = calculateEdpi({
    game: 'valorant',
    sourceDpi: 800,
    sensitivity: 0.35,
    targetDpi: 1600,
  });

  assert.equal(base.ok, true);
  assert.equal(doubled.ok, true);
  if (!base.ok || !doubled.ok) return;

  assertClose(doubled.data.cmPer360, base.data.cmPer360, 1e-9, 'cm/360 unchanged');
  assertClose(doubled.data.targetEdpi, base.data.targetEdpi, 1e-9, 'source targetEdpi unchanged');

  for (const row of doubled.data.conversions) {
    const baseRow = base.data.conversions.find((r) => r.game === row.game);
    assert.ok(baseRow);
    assertClose(row.convertedSensitivity, baseRow.convertedSensitivity / 2, 1e-9, row.game);
    assertClose(row.targetEdpi, baseRow.targetEdpi, 1e-9, `${row.game} target eDPI`);
  }
});

test('custom yaw calculates exact sensitivity and rejects invalid yaw values', () => {
  const valid = calculateEdpi({
    game: 'custom',
    sourceDpi: 1600,
    sensitivity: 1.25,
    targetDpi: 800,
    customYaw: 0.044,
  });
  assert.equal(valid.ok, true);
  if (!valid.ok) return;

  // 1.25 * 0.044 * 1600 = 88; CS2 target = 88 / (0.022 * 800) = 5.0
  assertClose(valid.data.sourceYaw, 0.044, 1e-9);
  assertClose(valid.data.edpi, 2000, 1e-9);
  const cs2Row = valid.data.conversions.find((r) => r.game === 'cs2');
  assert.ok(cs2Row);
  assertClose(cs2Row.convertedSensitivity, 5, 1e-9);
  assert.equal(
    valid.data.conversions.every((r) => !r.isSource),
    true,
  );

  for (const badYaw of [undefined, 0, -0.022, Number.NaN, Number.POSITIVE_INFINITY, MAX_YAW + 1]) {
    const res = calculateEdpi({
      game: 'custom',
      sourceDpi: 800,
      sensitivity: 1,
      targetDpi: 800,
      customYaw: badYaw,
    });
    assert.deepEqual(res, { ok: false, error: 'invalidCustomYaw' });
  }
});

test('classifySensitivity maps cm/360 into all five speed bands', () => {
  assert.equal(classifySensitivity(60), 'veryLow');
  assert.equal(classifySensitivity(55), 'veryLow');
  assert.equal(classifySensitivity(46.65), 'low');
  assert.equal(classifySensitivity(40), 'low');
  assert.equal(classifySensitivity(34), 'medium');
  assert.equal(classifySensitivity(28), 'medium');
  assert.equal(classifySensitivity(22), 'high');
  assert.equal(classifySensitivity(18), 'high');
  assert.equal(classifySensitivity(12), 'veryHigh');
});

test('validation rejects out-of-bounds DPI, sensitivity, and unknown game', () => {
  for (const badDpi of [0, -800, Number.NaN, Number.POSITIVE_INFINITY, MAX_DPI + 1]) {
    assert.deepEqual(
      calculateEdpi({ game: 'valorant', sourceDpi: badDpi, sensitivity: 0.35, targetDpi: 800 }),
      { ok: false, error: 'invalidSourceDpi' },
    );
    assert.deepEqual(
      calculateEdpi({ game: 'valorant', sourceDpi: 800, sensitivity: 0.35, targetDpi: badDpi }),
      { ok: false, error: 'invalidTargetDpi' },
    );
  }

  for (const badSens of [0, -0.5, Number.NaN, Number.POSITIVE_INFINITY, MAX_SENSITIVITY + 0.01]) {
    assert.deepEqual(
      calculateEdpi({ game: 'valorant', sourceDpi: 800, sensitivity: badSens, targetDpi: 800 }),
      { ok: false, error: 'invalidSensitivity' },
    );
  }

  assert.deepEqual(
    calculateEdpi({
      game: 'unknown' as 'valorant',
      sourceDpi: 800,
      sensitivity: 0.35,
      targetDpi: 800,
    }),
    { ok: false, error: 'invalidGame' },
  );
});

test('upper boundary inputs succeed and convertSensitivity helper matches formula', () => {
  const res = calculateEdpi({
    game: 'cs2',
    sourceDpi: MAX_DPI,
    sensitivity: MAX_SENSITIVITY,
    targetDpi: MAX_DPI,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(Number.isFinite(res.data.cmPer360), true);
  assert.equal(res.data.range, 'veryHigh');

  assertClose(convertSensitivity(0.35, GAME_YAW.valorant, 800, GAME_YAW.cs2, 1600), 0.556818, 1e-5);
});

test('speed range and pad note agree with the two-decimal cm/360 on screen', () => {
  const res = calculateEdpi({ game: 'cs2', sourceDpi: 800, sensitivity: 0.9447, targetDpi: 800 });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  // 54.9955... cm is displayed as 55.00 cm, so it belongs to the >= 55 cm band.
  assert.equal(res.data.cmPer360.toFixed(2), '55.00');
  assert.ok(res.data.cmPer360 < 55);
  assert.equal(res.data.range, 'veryLow');
  assert.equal(classifySensitivity(54.99), 'low');

  assert.equal(fitsOnPad(45.004), true);
  assert.equal(fitsOnPad(45.006), false);
});

test('inputs barely above zero report the offending field instead of Infinity', () => {
  const base = { game: 'valorant', sourceDpi: 800, sensitivity: 0.35, targetDpi: 800 } as const;
  const tiny = Number.MIN_VALUE;
  const cases = [
    [{ ...base, sensitivity: tiny }, 'invalidSensitivity'],
    [{ ...base, sourceDpi: tiny }, 'invalidSourceDpi'],
    [{ ...base, targetDpi: tiny }, 'invalidTargetDpi'],
    [{ ...base, game: 'custom', customYaw: tiny }, 'invalidCustomYaw'],
  ] as const;
  for (const [input, error] of cases) {
    assert.deepEqual(calculateEdpi(input), { ok: false, error });
  }

  const small = calculateEdpi({ ...base, sensitivity: 0.0001 });
  assert.equal(small.ok, true);
});

test('each error code points at its own form field', () => {
  assert.deepEqual(ERROR_FIELD, {
    invalidGame: 'game',
    invalidSourceDpi: 'sourceDpi',
    invalidTargetDpi: 'targetDpi',
    invalidSensitivity: 'sensitivity',
    invalidCustomYaw: 'customYaw',
  });
});

test('a tiny sensitivity or angle is never displayed as zero', () => {
  const show = (value: number, min: number, max: number) =>
    new Intl.NumberFormat('en', decimalOptions(value, min, max)).format(value);

  // At the smallest sensitivity the input offers, the Minecraft equivalent is about 0.0000467.
  const res = calculateEdpi({ game: 'valorant', sourceDpi: 800, sensitivity: 0.0001, targetDpi: 800 });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  const minecraft = res.data.conversions.find((r) => r.game === 'minecraft');
  assert.ok(minecraft);
  assert.equal(show(minecraft.convertedSensitivity, 2, 4), '0.000047');
  assert.equal(show(0.0000022, 3, 6), '0.0000022');

  // Ordinary values keep their usual precision.
  assert.equal(show(1.113636, 2, 4), '1.1136');
  assert.equal(show(0.35, 2, 4), '0.35');
  assert.equal(show(0.001, 2, 4), '0.001');
  assert.equal(show(0.07, 3, 6), '0.070');
});
