import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCsv,
  convertSensitivity,
  DEFAULT_INPUT,
  GAME_IDS,
  GAMES,
  getGame,
  isGameId,
  MAX_DPI,
  MAX_FOV,
  MAX_PAD_WIDTH_CM,
  MAX_SENSITIVITY,
  MIN_FOV,
  MIN_PAD_WIDTH_CM,
  PLAYSTYLE_PRESETS,
  sensitivityForCm360,
  type ConverterInput,
  type GameId,
} from '../src/apps/fps-sensitivity-converter/sensitivity.ts';

test('default worked example: Valorant 0.35 @ 800 DPI -> CS2 1.1136 @ 800 DPI', () => {
  const res = convertSensitivity(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const d = res.data;
  assert.equal(d.sourceGame, 'valorant');
  assert.equal(d.targetGame, 'cs2');
  assert.equal(d.sourceEdpi, 280);
  assert.ok(Math.abs(d.targetSensitivity - 1.1136363636) < 1e-6);
  assert.equal(d.targetSensitivity.toFixed(4), '1.1136');
  assert.ok(Math.abs(d.targetEdpi - 890.9090909) < 1e-4);
  assert.equal(d.targetEdpi.toFixed(1), '890.9');
  assert.ok(Math.abs(d.degPerCount - 0.0245) < 1e-9);
  assert.ok(Math.abs(d.countsPer360 - 14693.877551) < 1e-3);
  assert.ok(Math.abs(d.inPer360 - 18.367347) < 1e-4);
  assert.equal(d.inPer360.toFixed(2), '18.37');
  assert.ok(Math.abs(d.cmPer360 - 46.653061) < 1e-3);
  assert.equal(d.cmPer360.toFixed(2), '46.65');
  assert.ok(Math.abs(d.cmPer180 - 23.326531) < 1e-3);
  assert.equal(d.cmPer180.toFixed(2), '23.33');
  assert.equal(d.fitStatus, 'half180');
  assert.equal(d.conversions.length, 12);

  const ow2 = d.conversions.find((row) => row.game === 'overwatch2');
  assert.ok(ow2);
  assert.equal(ow2.convertedSensitivity.toFixed(4), '3.7121');
  assert.equal(ow2.targetEdpi.toFixed(1), '2969.7');

  const r6 = d.conversions.find((row) => row.game === 'r6');
  assert.ok(r6);
  assert.ok(Math.abs(r6.convertedSensitivity - (0.35 * 0.07) / 0.00572957795) < 1e-9);

  const fn = d.conversions.find((row) => row.game === 'fortnite');
  assert.ok(fn);
  assert.ok(Math.abs(fn.convertedSensitivity - (0.35 * 0.07) / 0.005555) < 1e-9);

  const rust = d.conversions.find((row) => row.game === 'rust');
  assert.ok(rust);
  assert.ok(Math.abs(rust.convertedSensitivity - (0.35 * 0.07) / 0.1125) < 1e-9);
});

test('contains 12 supported games with valid positive yaw and round-trips accurately', () => {
  assert.equal(GAMES.length, 12);
  assert.equal(GAME_IDS.length, 12);

  for (const id of GAME_IDS) {
    assert.equal(isGameId(id), true);
    const def = getGame(id);
    assert.ok(def);
    assert.ok(def.yaw > 0);
    assert.ok(def.defaultHfov >= MIN_FOV && def.defaultHfov <= MAX_FOV);

    const forward = convertSensitivity({
      ...DEFAULT_INPUT,
      sourceGame: 'valorant',
      targetGame: id,
    });
    if (!forward.ok) assert.fail(forward.error);

    const back = convertSensitivity({
      ...DEFAULT_INPUT,
      sourceGame: id,
      targetGame: 'valorant',
      sourceSensitivity: forward.data.targetSensitivity,
    });
    if (!back.ok) assert.fail(back.error);

    assert.ok(Math.abs(back.data.targetSensitivity - DEFAULT_INPUT.sourceSensitivity) < 1e-9);
    assert.ok(Math.abs(back.data.cmPer360 - forward.data.cmPer360) < 1e-9);
  }
  assert.equal(isGameId('nonexistent'), false);
});

test('cross-DPI scaling preserves physical cm/360 and scales target sensitivity inversely', () => {
  const res = convertSensitivity({
    ...DEFAULT_INPUT,
    targetDpi: 1600,
  });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.targetSensitivity.toFixed(4), '0.5568');
  assert.equal(res.data.cmPer360.toFixed(2), '46.65');
  assert.equal(res.data.targetEdpi.toFixed(1), '890.9');

  const res400 = convertSensitivity({
    ...DEFAULT_INPUT,
    targetDpi: 400,
  });
  if (!res400.ok) assert.fail(res400.error);
  assert.equal(res400.data.targetSensitivity.toFixed(4), '2.2273');
  assert.equal(res400.data.cmPer360.toFixed(2), '46.65');
});

test('mousepad fit status covers full360, half180, and tight180 boundaries', () => {
  const full = convertSensitivity({ ...DEFAULT_INPUT, padWidthCm: 46.66 });
  if (!full.ok) assert.fail(full.error);
  assert.equal(full.data.fitStatus, 'full360');

  const deskmat = convertSensitivity({ ...DEFAULT_INPUT, padWidthCm: 90 });
  if (!deskmat.ok) assert.fail(deskmat.error);
  assert.equal(deskmat.data.fitStatus, 'full360');
  assert.ok(deskmat.data.padRatio360 < 0.6);

  const half = convertSensitivity({ ...DEFAULT_INPUT, padWidthCm: 45 });
  if (!half.ok) assert.fail(half.error);
  assert.equal(half.data.fitStatus, 'half180');

  const tight = convertSensitivity({ ...DEFAULT_INPUT, padWidthCm: 20 });
  if (!tight.ok) assert.fail(tight.error);
  assert.equal(tight.data.fitStatus, 'tight180');
  assert.ok(tight.data.padRatio180 > 1);
});

test('playstyle presets invert cleanly back to their target cm/360', () => {
  for (const preset of PLAYSTYLE_PRESETS) {
    const sens = sensitivityForCm360('valorant', 800, preset.cmPer360);
    assert.ok(sens !== null);
    const check = convertSensitivity({
      ...DEFAULT_INPUT,
      sourceGame: 'valorant',
      sourceDpi: 800,
      sourceSensitivity: sens,
    });
    if (!check.ok) assert.fail(check.error);
    assert.ok(Math.abs(check.data.cmPer360 - preset.cmPer360) < 1e-6);
  }
  assert.equal(sensitivityForCm360('valorant', 0, 40), null);
  assert.equal(sensitivityForCm360('valorant', 800, -10), null);
  assert.equal(sensitivityForCm360('bad' as GameId, 800, 40), null);
});

test('Monitor Distance Horizontal 0% and 100% FOV matching behaves accurately', () => {
  const sameFov = convertSensitivity({
    ...DEFAULT_INPUT,
    sourceHfov: 103,
    targetHfov: 103,
  });
  if (!sameFov.ok) assert.fail(sameFov.error);
  assert.ok(Math.abs(sameFov.data.fovMatch.ratio0Pct - 1) < 1e-9);
  assert.ok(Math.abs(sameFov.data.fovMatch.ratio100Pct - 1) < 1e-9);
  assert.ok(Math.abs(sameFov.data.fovMatch.sensitivity0Pct - sameFov.data.targetSensitivity) < 1e-9);

  // Zooming in (smaller target FOV) yields smaller sensitivity for both 0% and 100% MDH.
  const zoomIn = convertSensitivity({
    ...DEFAULT_INPUT,
    sourceHfov: 106,
    targetHfov: 70,
  });
  if (!zoomIn.ok) assert.fail(zoomIn.error);
  assert.ok(zoomIn.data.fovMatch.ratio0Pct < 1);
  assert.ok(zoomIn.data.fovMatch.ratio100Pct < 1);
  assert.ok(zoomIn.data.fovMatch.sensitivity0Pct < zoomIn.data.targetSensitivity);
  assert.ok(zoomIn.data.fovMatch.sensitivity100Pct < zoomIn.data.targetSensitivity);

  // Default Valorant (103°) -> CS2 (106.26°) slight widening increases ratio above 1.
  const defaultFov = convertSensitivity(DEFAULT_INPUT);
  if (!defaultFov.ok) assert.fail(defaultFov.error);
  assert.ok(defaultFov.data.fovMatch.ratio0Pct > 1.05);
  assert.ok(defaultFov.data.fovMatch.ratio100Pct > 1.03);
});

test('rejects invalid and out-of-range inputs with explicit error codes', () => {
  const cases: { input: ConverterInput; expected: string }[] = [
    { input: { ...DEFAULT_INPUT, sourceGame: 'unknown' as GameId }, expected: 'invalidSourceGame' },
    { input: { ...DEFAULT_INPUT, targetGame: 'unknown' as GameId }, expected: 'invalidTargetGame' },
    { input: { ...DEFAULT_INPUT, sourceSensitivity: 0 }, expected: 'invalidSensitivity' },
    { input: { ...DEFAULT_INPUT, sourceSensitivity: Number.NaN }, expected: 'invalidSensitivity' },
    { input: { ...DEFAULT_INPUT, sourceSensitivity: MAX_SENSITIVITY + 1 }, expected: 'invalidSensitivity' },
    { input: { ...DEFAULT_INPUT, sourceDpi: 0 }, expected: 'invalidSourceDpi' },
    { input: { ...DEFAULT_INPUT, sourceDpi: MAX_DPI + 1 }, expected: 'invalidSourceDpi' },
    { input: { ...DEFAULT_INPUT, targetDpi: -400 }, expected: 'invalidTargetDpi' },
    { input: { ...DEFAULT_INPUT, targetDpi: Number.POSITIVE_INFINITY }, expected: 'invalidTargetDpi' },
    { input: { ...DEFAULT_INPUT, padWidthCm: MIN_PAD_WIDTH_CM - 1 }, expected: 'invalidPadWidth' },
    { input: { ...DEFAULT_INPUT, padWidthCm: MAX_PAD_WIDTH_CM + 1 }, expected: 'invalidPadWidth' },
    { input: { ...DEFAULT_INPUT, sourceHfov: MIN_FOV - 1 }, expected: 'invalidSourceFov' },
    { input: { ...DEFAULT_INPUT, targetHfov: MAX_FOV + 1 }, expected: 'invalidTargetFov' },
  ];

  for (const item of cases) {
    const res = convertSensitivity(item.input);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error, item.expected);
    }
  }
});

test('CSV export produces 1 header row + 12 games and escapes special characters', () => {
  const res = convertSensitivity(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const csv = buildCsv(res.data, {
    headers: ['Game', 'Engine', 'Yaw', 'Sens', 'DPI', 'eDPI', 'cm/360', 'in/360', '180'],
    gameName: (id: GameId) => (id === 'cs2' ? 'CS2, "Source 2"' : id),
    engineName: (engineKey: string) => engineKey,
  });

  const lines: string[] = csv.trim().split('\n');
  assert.equal(lines.length, 13);
  assert.equal(lines[0], 'Game,Engine,Yaw,Sens,DPI,eDPI,cm/360,in/360,180');
  assert.ok(lines.some((line: string) => line.startsWith('"CS2, ""Source 2""",source2,')));
  assert.ok(lines.some((line: string) => line.includes(',1.1136,800,890.9,46.65,18.37,23.33')));
});
