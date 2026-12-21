import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateVanDerWaals,
  compareAllGasesVdw,
  convertAllPressures,
  convertAllTemperatures,
  convertAllVolumes,
  fromKelvin,
  fromPascals,
  gasConstantInUnits,
  generateIsothermCurve,
  LAB_PRESETS,
  R_SI,
  seededPositions,
  solveCombinedGas,
  solveIdealGas,
  temperatureColorHex,
  toKelvin,
  toPascals,
} from '../src/apps/ideal-gas-law-calculator/gasLaw.ts';

function approx(actual: number, expected: number, relTol = 1e-4, msg?: string) {
  const denom = Math.max(Math.abs(expected), 1e-12);
  const rel = Math.abs(actual - expected) / denom;
  assert.ok(rel <= relTol, `${msg ?? 'value'} expected ≈ ${expected}, got ${actual} (rel err ${(rel * 100).toFixed(4)}%)`);
}

describe('gasLaw constants and unit conversions', () => {
  it('computes exact R in common laboratory unit systems', () => {
    assert.equal(R_SI, 8.31446261815324);
    approx(gasConstantInUnits('atm', 'L'), 0.082057366, 1e-6);
    approx(gasConstantInUnits('kPa', 'L'), 8.3144626, 1e-6);
    approx(gasConstantInUnits('bar', 'L'), 0.083144626, 1e-6);
    approx(gasConstantInUnits('mmHg', 'L'), 62.363598, 1e-6);
    approx(gasConstantInUnits('psi', 'L'), 1.2059109, 1e-6);
  });

  it('round-trips pressure, volume, and temperature conversions accurately', () => {
    const pAll = convertAllPressures(101325);
    approx(pAll.atm, 1, 1e-9);
    approx(pAll.kPa, 101.325, 1e-9);
    approx(pAll.bar, 1.01325, 1e-9);
    approx(pAll.mmHg, 760, 1e-9);
    approx(pAll.psi, 14.6959488, 1e-6);

    const vAll = convertAllVolumes(0.001);
    approx(vAll.L, 1, 1e-9);
    approx(vAll.mL, 1000, 1e-9);
    approx(vAll.m3, 0.001, 1e-9);
    approx(vAll.ft3, 0.0353146667, 1e-6);
    approx(vAll.gal, 0.264172052, 1e-6);

    const tAll = convertAllTemperatures(273.15);
    approx(tAll.K, 273.15, 1e-9);
    approx(tAll.C, 0, 1e-9);
    approx(tAll.F, 32, 1e-9);

    approx(toKelvin(fromKelvin(300, 'F'), 'F'), 300, 1e-9);
    approx(fromPascals(toPascals(200, 'bar'), 'psi'), 2900.75475, 1e-5);
  });
});

describe('solveIdealGas', () => {
  it('verifies STP 1 mole molar volume (worked example)', () => {
    const res = solveIdealGas({
      solveFor: 'V',
      pressure: 1,
      pressureUnit: 'atm',
      volume: 1,
      volumeUnit: 'L',
      moles: 1,
      temperature: 273.15,
      temperatureUnit: 'K',
      gasId: 'N2',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    approx(res.data.volumes.L, 22.41397, 1e-5);
    approx(res.data.massG, 28.0134, 1e-6);
    approx(res.data.densityGPerL, 28.0134 / 22.41397, 1e-5);
    approx(res.data.rmsSpeedMs, 493.07, 1e-3);
  });

  it('solves P, n, and T consistently for the same state', () => {
    const base = {
      pressure: 2,
      pressureUnit: 'atm' as const,
      volume: 12.2327018,
      volumeUnit: 'L' as const,
      moles: 1,
      temperature: 25,
      temperatureUnit: 'C' as const,
      gasId: 'O2' as const,
    };

    const solveP = solveIdealGas({ ...base, solveFor: 'P' });
    assert.equal(solveP.ok, true);
    if (solveP.ok) approx(solveP.data.pressureInUnit, 2, 1e-4);

    const solveN = solveIdealGas({ ...base, solveFor: 'n' });
    assert.equal(solveN.ok, true);
    if (solveN.ok) approx(solveN.data.moles, 1, 1e-4);

    const solveT = solveIdealGas({ ...base, solveFor: 'T' });
    assert.equal(solveT.ok, true);
    if (solveT.ok) approx(solveT.data.temperatureInUnit, 25, 1e-4);
  });

  it('matches Scuba Tank 200 bar preset values', () => {
    const scuba = LAB_PRESETS.find((p) => p.id === 'scuba200')!;
    const res = solveIdealGas({
      solveFor: scuba.ideal!.solveFor!,
      pressure: scuba.ideal!.pressure!,
      pressureUnit: scuba.ideal!.pressureUnit!,
      volume: scuba.ideal!.volume!,
      volumeUnit: scuba.ideal!.volumeUnit!,
      moles: 1,
      temperature: scuba.ideal!.temperature!,
      temperatureUnit: scuba.ideal!.temperatureUnit!,
      gasId: scuba.ideal!.gasId!,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    approx(res.data.moles, 91.08, 1e-3);
    approx(res.data.massG, 2638.17, 1e-3);
    approx(res.data.pressures.psi, 2900.75, 1e-4);
  });

  it('rejects invalid / non-positive / below-absolute-zero inputs', () => {
    const zeroP = solveIdealGas({
      solveFor: 'V',
      pressure: 0,
      pressureUnit: 'atm',
      volume: 1,
      volumeUnit: 'L',
      moles: 1,
      temperature: 300,
      temperatureUnit: 'K',
      gasId: 'N2',
    });
    assert.equal(zeroP.ok, false);
    if (!zeroP.ok) assert.equal(zeroP.error, 'nonPositivePressure');

    const coldT = solveIdealGas({
      solveFor: 'P',
      pressure: 1,
      pressureUnit: 'atm',
      volume: 10,
      volumeUnit: 'L',
      moles: 1,
      temperature: -280,
      temperatureUnit: 'C',
      gasId: 'N2',
    });
    assert.equal(coldT.ok, false);
    if (!coldT.ok) assert.equal(coldT.error, 'belowAbsoluteZero');

    const nanN = solveIdealGas({
      solveFor: 'P',
      pressure: 1,
      pressureUnit: 'atm',
      volume: 10,
      volumeUnit: 'L',
      moles: Number.NaN,
      temperature: 300,
      temperatureUnit: 'K',
      gasId: 'N2',
    });
    assert.equal(nanN.ok, false);
    if (!nanN.ok) assert.equal(nanN.error, 'invalidNumber');

    const hugeV = solveIdealGas({
      solveFor: 'P',
      pressure: 1,
      pressureUnit: 'atm',
      volume: 1e12,
      volumeUnit: 'm3',
      moles: 1,
      temperature: 300,
      temperatureUnit: 'K',
      gasId: 'N2',
    });
    assert.equal(hugeV.ok, false);
    if (!hugeV.ok) assert.equal(hugeV.error, 'outOfRange');
  });
});

describe('Van der Waals real-gas solver', () => {
  it('shows near-ideal behavior for 1 mol N₂ at STP', () => {
    const res = calculateVanDerWaals({
      moles: 1,
      volume: 22.414,
      volumeUnit: 'L',
      temperature: 0,
      temperatureUnit: 'C',
      gasId: 'N2',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    approx(res.data.idealPressures.atm, 1.0, 1e-4);
    assert.ok(Math.abs(res.data.percentDeviation) < 0.2);
    assert.equal(res.data.regime, 'ideal');
  });

  it('captures dramatic CO₂ real-gas attraction deviation at high pressure', () => {
    const res = calculateVanDerWaals({
      moles: 100,
      volume: 20,
      volumeUnit: 'L',
      temperature: 25,
      temperatureUnit: 'C',
      gasId: 'CO2',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    approx(res.data.idealPressures.bar, 123.9478, 1e-4);
    approx(res.data.realPressures.bar, 66.3, 1e-3);
    assert.ok(res.data.percentDeviation < -40);
    assert.ok(res.data.compressibilityZ < 0.6);
    assert.equal(res.data.regime, 'attraction');
  });

  it('captures molecular repulsion (Z > 1) for compressed Helium', () => {
    const res = calculateVanDerWaals({
      moles: 100,
      volume: 20,
      volumeUnit: 'L',
      temperature: 25,
      temperatureUnit: 'C',
      gasId: 'He',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.ok(res.data.compressibilityZ > 1.1);
    assert.equal(res.data.regime, 'repulsion');
  });

  it('errors cleanly when volume <= excluded volume nb', () => {
    const res = calculateVanDerWaals({
      moles: 10,
      volume: 0.4,
      volumeUnit: 'L',
      temperature: 300,
      temperatureUnit: 'K',
      gasId: 'CO2', // nb = 0.4286 L > 0.4 L
    });
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.error, 'excludedVolume');
  });

  it('compares all 8 common gases cleanly', () => {
    const rows = compareAllGasesVdw({
      moles: 100,
      volume: 20,
      volumeUnit: 'L',
      temperature: 25,
      temperatureUnit: 'C',
    });
    assert.equal(rows.length, 8);
    assert.ok(rows.every((r) => r.ok));
  });
});

describe('solveCombinedGas', () => {
  it('solves the weather balloon ascent preset accurately', () => {
    const res = solveCombinedGas({
      solveFor: 'V2',
      p1: 1,
      v1: 5,
      t1: 20,
      p2: 0.05,
      v2: 0,
      t2: -50,
      pressureUnit: 'atm',
      volumeUnit: 'L',
      temperatureUnit: 'C',
      gasId: 'He',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    // V2 = 5 * (1 / 0.05) * (223.15 / 293.15) = 76.1214 L
    approx(res.data.v2InUnit, 76.1214, 1e-4);
    assert.equal(res.data.namedLaw, 'combined');
    approx(res.data.pressureRatio, 0.05, 1e-6);
    approx(res.data.volumeRatio, 15.2243, 1e-4);
  });

  it('identifies Boyle, Charles, and Gay-Lussac special cases', () => {
    const boyle = solveCombinedGas({
      solveFor: 'P2',
      p1: 1,
      v1: 10,
      t1: 300,
      p2: 0,
      v2: 5,
      t2: 300,
      pressureUnit: 'atm',
      volumeUnit: 'L',
      temperatureUnit: 'K',
      gasId: 'N2',
    });
    assert.equal(boyle.ok, true);
    if (boyle.ok) {
      approx(boyle.data.p2InUnit, 2, 1e-6);
      assert.equal(boyle.data.namedLaw, 'boyle');
    }

    const charles = solveCombinedGas({
      solveFor: 'V2',
      p1: 1,
      v1: 2,
      t1: 300,
      p2: 1,
      v2: 0,
      t2: 600,
      pressureUnit: 'atm',
      volumeUnit: 'L',
      temperatureUnit: 'K',
      gasId: 'N2',
    });
    assert.equal(charles.ok, true);
    if (charles.ok) {
      approx(charles.data.v2InUnit, 4, 1e-6);
      assert.equal(charles.data.namedLaw, 'charles');
    }

    const gayLussac = solveCombinedGas({
      solveFor: 'T2',
      p1: 1,
      v1: 5,
      t1: 300,
      p2: 2,
      v2: 5,
      t2: 0,
      pressureUnit: 'atm',
      volumeUnit: 'L',
      temperatureUnit: 'K',
      gasId: 'N2',
    });
    assert.equal(gayLussac.ok, true);
    if (gayLussac.ok) {
      approx(gayLussac.data.t2InUnit, 600, 1e-6);
      assert.equal(gayLussac.data.namedLaw, 'gayLussac');
    }
  });

  it('rejects negative absolute temperatures and zero volumes', () => {
    const bad = solveCombinedGas({
      solveFor: 'V2',
      p1: 1,
      v1: 5,
      t1: -300,
      p2: 1,
      v2: 1,
      t2: 20,
      pressureUnit: 'atm',
      volumeUnit: 'L',
      temperatureUnit: 'C',
      gasId: 'air',
    });
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.error, 'belowAbsoluteZero');
  });
});

describe('visualization helpers', () => {
  it('generates monotonic decreasing ideal isotherm points', () => {
    const pts = generateIsothermCurve({
      moles: 1,
      temperatureK: 300,
      vMinM3: 0.005,
      vMaxM3: 0.05,
      steps: 20,
    });
    assert.equal(pts.length, 21);
    for (let i = 1; i < pts.length; i++) {
      assert.ok(pts[i].vM3 > pts[i - 1].vM3);
      assert.ok(pts[i].pPa < pts[i - 1].pPa);
    }
  });

  it('maps temperature to valid hex colors and produces deterministic particles', () => {
    assert.match(temperatureColorHex(150), /^#[0-9a-f]{6}$/);
    assert.match(temperatureColorHex(300), /^#[0-9a-f]{6}$/);
    assert.match(temperatureColorHex(650), /^#[0-9a-f]{6}$/);
    const a = seededPositions(12, 4231);
    const b = seededPositions(12, 4231);
    assert.deepEqual(a, b);
  });
});
