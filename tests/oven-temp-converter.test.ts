import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cToF,
  convertOven,
  findClosestGasMark,
  fToC,
  GAS_MARKS,
  isValidMinutes,
  isValidTemp,
  switchTempUnit,
} from '../src/apps/oven-temp-converter/oven.ts';

test('converts the worked example: 350F, 30 min conventional', () => {
  const res = convertOven(350, 'F', 30, 'conventional');
  assert.ok(res);
  assert.deepEqual(res.conventional, { c: 177, f: 350, min: 30 });
  assert.deepEqual(res.fan, { c: 157, f: 325, min: 30 });
  assert.deepEqual(res.airFryer, { c: 157, f: 325, min: 24 });
  assert.equal(res.gasMark, '4');
});

test('converts from fan and air-fryer modes back to conventional equivalent', () => {
  const fromFan = convertOven(180, 'C', 25, 'fan');
  assert.ok(fromFan);
  assert.equal(fromFan.conventional.c, 200);
  assert.equal(fromFan.fan.c, 180);
  assert.equal(fromFan.airFryer.min, 20);
  assert.equal(fromFan.gasMark, '6');

  const fromAirFryer = convertOven(375, 'F', 20, 'air-fryer');
  assert.ok(fromAirFryer);
  assert.equal(fromAirFryer.conventional.f, 400);
  assert.equal(fromAirFryer.conventional.min, 25);
  assert.equal(fromAirFryer.airFryer.f, 375);
  assert.equal(fromAirFryer.airFryer.min, 20);
});

test('fToC, cToF, and Gas Mark lookup match reference table', () => {
  assert.equal(Math.round(fToC(350)), 177);
  assert.equal(Math.round(cToF(180)), 356);
  assert.equal(GAS_MARKS.length, 12);
  assert.equal(findClosestGasMark(220, 'C').mark, '7');
  assert.equal(findClosestGasMark(225, 'F').mark, '1/4');
  assert.equal(findClosestGasMark(500, 'F').mark, '10');
});

test('validates bounds and allows 0 minutes for temperature-only conversion', () => {
  assert.equal(isValidTemp(100, 'F'), true);
  assert.equal(isValidTemp(99, 'F'), false);
  assert.equal(isValidTemp(315, 'C'), true);
  assert.equal(isValidTemp(316, 'C'), false);
  assert.equal(isValidMinutes(0), true);
  assert.equal(isValidMinutes(1440), true);
  assert.equal(isValidMinutes(-1), false);
  assert.equal(isValidMinutes(1441), false);

  const tempOnly = convertOven(200, 'C', 0, 'conventional');
  assert.ok(tempOnly);
  assert.equal(tempOnly.airFryer.min, 0);
  assert.equal(convertOven(Number.NaN, 'F', 30, 'conventional'), null);
  assert.equal(convertOven(700, 'F', 30, 'conventional'), null);
  assert.equal(convertOven(350, 'F', -5, 'conventional'), null);
});

test('switching units and back restores the original value', () => {
  const c = switchTempUnit('350', 'C', null);
  assert.equal(c, '177');
  assert.equal(switchTempUnit(c, 'F', { from: '350', to: c }), '350');
});

test('switching units converts boundary values even when they leave the range', () => {
  assert.equal(switchTempUnit('100', 'C', null), '38');
  assert.equal(switchTempUnit('600', 'C', null), '316');
  assert.equal(switchTempUnit('316', 'F', { from: '600', to: '316' }), '600');
});

test('switching units leaves empty or invalid input untouched', () => {
  assert.equal(switchTempUnit('', 'C', null), '');
  assert.equal(switchTempUnit('700', 'C', null), '700');
  assert.equal(switchTempUnit('abc', 'F', null), 'abc');
});
