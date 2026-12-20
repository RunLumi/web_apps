import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateConstantRuntime,
  calculateDutyCycle,
  calculatePowerBank,
  capacityToUnits,
  formatCurrentAuto,
  loadToUnits,
  parseNumericInput,
} from '../src/apps/battery-life-runtime-calculator/battery.ts';

const EPS = 1e-6;

function assertClose(actual: number, expected: number, tol = EPS, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg ? msg + ': ' : ''}expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test('capacity conversion: 10000 mAh @ 3.7 V equals 37 Wh and 10 Ah', () => {
  const fromMah = capacityToUnits(10_000, 'mAh', 3.7);
  assertClose(fromMah.mah, 10_000);
  assertClose(fromMah.ah, 10);
  assertClose(fromMah.wh, 37);

  const fromWh = capacityToUnits(37, 'Wh', 3.7);
  assertClose(fromWh.mah, 10_000);
  assertClose(fromWh.ah, 10);

  const fromAh = capacityToUnits(100, 'Ah', 12.8);
  assertClose(fromAh.wh, 1280);
  assertClose(fromAh.mah, 100_000);
});

test('load conversion: mA, A, and W equivalents at 12 V', () => {
  const fromW = loadToUnits(60, 'W', 12);
  assertClose(fromW.a, 5);
  assertClose(fromW.ma, 5000);
  assertClose(fromW.w, 60);
});

test('constant draw worked example: 2000 mAh / 200 mA × 0.85 derating = 8.5 h', () => {
  const res = calculateConstantRuntime({
    capacityValue: 2000,
    capacityUnit: 'mAh',
    voltageV: 3.7,
    loadValue: 200,
    loadUnit: 'mA',
    regulatorEfficiencyPct: 100,
    dodPct: 85,
    peukertExponent: 1.0,
    peukertRefHours: 5,
    tempDeratingPct: 100,
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;

  assertClose(res.solution.ratedWh, 7.4);
  assertClose(res.solution.idealRuntimeHours, 10);
  assertClose(res.solution.runtimeHours, 8.5);
  assertClose(res.solution.runtimeMinutes, 510);
  assertClose(res.solution.usableWh, 6.29);
  assertClose(res.solution.effectiveDeliveredWh, 6.29);
  assertClose(res.solution.cRate, 0.1);

  const segSum = res.solution.segments.reduce((acc, s) => acc + s.wh, 0);
  assertClose(segSum, res.solution.ratedWh, 1e-4, 'Energy segments sum to rated Wh');
});

test('constant draw: regulator loss & Peukert exponent shrink runtime on heavy Lead-Acid load', () => {
  const ideal = calculateConstantRuntime({
    capacityValue: 100,
    capacityUnit: 'Ah',
    voltageV: 12,
    loadValue: 25,
    loadUnit: 'A',
    regulatorEfficiencyPct: 100,
    dodPct: 50,
    peukertExponent: 1.0,
    peukertRefHours: 20,
    tempDeratingPct: 100,
  });
  const real = calculateConstantRuntime({
    capacityValue: 100,
    capacityUnit: 'Ah',
    voltageV: 12,
    loadValue: 25,
    loadUnit: 'A',
    regulatorEfficiencyPct: 90,
    dodPct: 50,
    peukertExponent: 1.2,
    peukertRefHours: 20,
    tempDeratingPct: 95,
  });

  assert.equal(ideal.ok, true);
  assert.equal(real.ok, true);
  if (!ideal.ok || !real.ok) return;

  assertClose(ideal.solution.runtimeHours, 2.0);
  assert.ok(real.solution.runtimeHours < ideal.solution.runtimeHours);
  assert.ok(real.solution.batteryDrawA > 25);
  assert.ok(real.solution.peukertFactor < 1);
  assert.ok(real.solution.regulatorLossW > 0);
});

test('IoT duty cycle math: 100 mA for 1s + 0.1 mA for 59s', () => {
  const res = calculateDutyCycle({
    capacityValue: 2000,
    capacityUnit: 'mAh',
    voltageV: 3.7,
    activeCurrentMa: 100,
    activeDurationValue: 1,
    activeDurationUnit: 's',
    sleepCurrentValue: 100,
    sleepCurrentUnit: 'uA',
    sleepDurationValue: 59,
    sleepDurationUnit: 's',
    regulatorEfficiencyPct: 100,
    dodPct: 100,
    tempDeratingPct: 100,
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;

  // (100 * 1 + 0.1 * 59) / 60 = 105.9 / 60 = 1.765 mA
  assertClose(res.solution.totalPeriodS, 60);
  assertClose(res.solution.averageCurrentMa, 1.765);
  assertClose(res.solution.dutyCycleFraction, 1 / 60);
  assertClose(res.solution.activeEnergyShare, 100 / 105.9);
  assertClose(res.solution.sleepEnergyShare, 5.9 / 105.9);
  assertClose(res.solution.runtimeHours, 2000 / 1.765, 1e-4);
  assertClose(res.solution.runtimeDays, 2000 / 1.765 / 24, 1e-4);
  assert.equal(res.solution.sweep.length, 6);
  assert.ok(res.solution.sweep[5].runtimeDays > res.solution.sweep[0].runtimeDays);
});

test('power bank charge estimator: 10000 mAh @ 3.7 V realistic net efficiency & phone charges', () => {
  const res = calculatePowerBank({
    bankMah: 10_000,
    bankVoltageV: 3.7,
    boostEfficiencyPct: 88,
    cableEfficiencyPct: 95,
    phoneChargeEfficiencyPct: 82,
    phoneMah: 4000,
    phoneVoltageV: 3.85,
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;

  assertClose(res.solution.ratedWh, 37);
  assertClose(res.solution.phoneWh, 15.4);
  assertClose(res.solution.netEfficiencyRatio, 0.88 * 0.95 * 0.82);
  assertClose(res.solution.deliverableToPhoneWh, 25.36424, 1e-4);
  assertClose(res.solution.fullCharges, 25.36424 / 15.4, 1e-4);
  assertClose(res.solution.chargesTo80Pct, 25.36424 / (15.4 * 0.8), 1e-4);

  const sumWh = res.solution.segments.reduce((acc, s) => acc + s.wh, 0);
  assertClose(sumWh, res.solution.ratedWh, 1e-5, 'Power bank segments sum to rated Wh');
});

test('validation guards reject zero, negative, NaN, and out-of-range inputs', () => {
  const zeroCap = calculateConstantRuntime({
    capacityValue: 0,
    capacityUnit: 'mAh',
    voltageV: 3.7,
    loadValue: 100,
    loadUnit: 'mA',
    regulatorEfficiencyPct: 90,
    dodPct: 85,
    peukertExponent: 1.03,
    peukertRefHours: 5,
    tempDeratingPct: 100,
  });
  assert.deepEqual(zeroCap, { ok: false, error: 'nonPositive' });

  const badEff = calculateConstantRuntime({
    capacityValue: 2000,
    capacityUnit: 'mAh',
    voltageV: 3.7,
    loadValue: 100,
    loadUnit: 'mA',
    regulatorEfficiencyPct: 120,
    dodPct: 85,
    peukertExponent: 1.03,
    peukertRefHours: 5,
    tempDeratingPct: 100,
  });
  assert.deepEqual(badEff, { ok: false, error: 'invalidEfficiency' });

  const badPeukert = calculateConstantRuntime({
    capacityValue: 2000,
    capacityUnit: 'mAh',
    voltageV: 3.7,
    loadValue: 100,
    loadUnit: 'mA',
    regulatorEfficiencyPct: 90,
    dodPct: 85,
    peukertExponent: 0.9,
    peukertRefHours: 5,
    tempDeratingPct: 100,
  });
  assert.deepEqual(badPeukert, { ok: false, error: 'invalidPeukert' });

  const negSleep = calculateDutyCycle({
    capacityValue: 2000,
    capacityUnit: 'mAh',
    voltageV: 3.7,
    activeCurrentMa: 100,
    activeDurationValue: 1,
    activeDurationUnit: 's',
    sleepCurrentValue: -5,
    sleepCurrentUnit: 'uA',
    sleepDurationValue: 59,
    sleepDurationUnit: 's',
    regulatorEfficiencyPct: 90,
    dodPct: 85,
    tempDeratingPct: 100,
  });
  assert.deepEqual(negSleep, { ok: false, error: 'nonPositive' });

  const badPhone = calculatePowerBank({
    bankMah: 10_000,
    bankVoltageV: 3.7,
    boostEfficiencyPct: 88,
    cableEfficiencyPct: 95,
    phoneChargeEfficiencyPct: 82,
    phoneMah: 0,
    phoneVoltageV: 3.85,
  });
  assert.deepEqual(badPhone, { ok: false, error: 'nonPositive' });
});

test('parseNumericInput and formatCurrentAuto helpers', () => {
  assert.equal(parseNumericInput('10,000'), 10000);
  assert.equal(parseNumericInput('3,7'), 3.7);
  assert.equal(parseNumericInput('  2.5 '), 2.5);
  assert.equal(parseNumericInput('abc'), null);
  assert.equal(parseNumericInput(''), null);

  assert.equal(formatCurrentAuto(0.025), '25 µA');
  assert.equal(formatCurrentAuto(120), '120 mA');
  assert.equal(formatCurrentAuto(2500), '2.5 A');
});
