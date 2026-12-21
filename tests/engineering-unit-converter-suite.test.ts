import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CATEGORIES,
  ENGINEERING_BENCHMARKS,
  buildMatrixCsv,
  buildMatrixPlainText,
  clampSigDigits,
  computeLogScaleItems,
  convertAllInCategory,
  convertValue,
  formatEngineeringValue,
  formatExactPowerLabel,
  getCategoryDef,
  getConversionFactor,
  getTemperatureFormula,
  getUnitDef,
  validateInput,
} from '../src/apps/engineering-unit-converter-suite/units.ts';

function assertClose(actual: number, expected: number, relTol = 1e-9, msg?: string) {
  if (expected === 0) {
    assert.ok(Math.abs(actual) <= relTol, msg ?? `Expected ~0, got ${actual}`);
    return;
  }
  const relErr = Math.abs(actual - expected) / Math.abs(expected);
  assert.ok(
    relErr <= relTol,
    msg ?? `Expected ${actual} ≈ ${expected} (relErr=${relErr}, tol=${relTol})`,
  );
}

describe('Engineering Unit Converter Suite — Catalog & Structure', () => {
  it('defines all 9 required categories with exact unit counts', () => {
    const ids = CATEGORIES.map((c) => c.id);
    assert.deepEqual(ids, [
      'length',
      'mass',
      'volume',
      'pressure',
      'torque',
      'energy',
      'power',
      'speed',
      'temperature',
    ]);
    assert.equal(getCategoryDef('length').units.length, 11);
    assert.equal(getCategoryDef('mass').units.length, 10);
    assert.equal(getCategoryDef('volume').units.length, 13);
    assert.equal(getCategoryDef('pressure').units.length, 9);
    assert.equal(getCategoryDef('torque').units.length, 8);
    assert.equal(getCategoryDef('energy').units.length, 10);
    assert.equal(getCategoryDef('power').units.length, 7);
    assert.equal(getCategoryDef('speed').units.length, 6);
    assert.equal(getCategoryDef('temperature').units.length, 4);
  });

  it('has valid benchmark presets referencing existing categories and units', () => {
    assert.ok(ENGINEERING_BENCHMARKS.length >= 6);
    for (const bm of ENGINEERING_BENCHMARKS) {
      const cat = getCategoryDef(bm.category);
      assert.ok(getUnitDef(cat, bm.unitId));
      assert.ok(getUnitDef(cat, bm.targetUnitId));
      assert.ok(Number.isFinite(bm.value));
    }
  });
});

describe('Engineering Unit Converter Suite — Worked Example & NIST SP 811 Factors', () => {
  it('matches the worked torque example (100 N·m at 6 sig digits)', () => {
    const torque = getCategoryDef('torque');
    const nm = getUnitDef(torque, 'Nm');
    const lbfFt = getUnitDef(torque, 'lbf-ft');
    const lbfIn = getUnitDef(torque, 'lbf-in');
    const kgfM = getUnitDef(torque, 'kgf-m');

    const toLbfFt = convertValue(100, torque, nm, lbfFt);
    const toLbfIn = convertValue(100, torque, nm, lbfIn);
    const toKgfM = convertValue(100, torque, nm, kgfM);

    assert.equal(formatEngineeringValue(toLbfFt, 6, false), '73.7562');
    assert.equal(formatEngineeringValue(toLbfIn, 6, false), '885.075');
    assert.equal(formatEngineeringValue(toKgfM, 6, false), '10.1972');

    const factor = getConversionFactor(torque, nm, lbfFt);
    assert.ok(factor !== null);
    assert.equal(formatEngineeringValue(factor, 6, false), '0.737562');
  });

  it('converts exact Length NIST SP 811 identities', () => {
    const cat = getCategoryDef('length');
    assertClose(convertValue(1, cat, getUnitDef(cat, 'in'), getUnitDef(cat, 'mm')), 25.4, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'ft'), getUnitDef(cat, 'm')), 0.3048, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'yd'), getUnitDef(cat, 'm')), 0.9144, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'mi'), getUnitDef(cat, 'km')), 1.609344, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'nmi'), getUnitDef(cat, 'm')), 1852, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'm'), getUnitDef(cat, 'nm')), 1e9, 1e-12);
  });

  it('converts exact Mass NIST SP 811 identities', () => {
    const cat = getCategoryDef('mass');
    assertClose(convertValue(1, cat, getUnitDef(cat, 'lb'), getUnitDef(cat, 'kg')), 0.45359237, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'lb'), getUnitDef(cat, 'oz')), 16, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'st'), getUnitDef(cat, 'lb')), 14, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'short-ton'), getUnitDef(cat, 'lb')), 2000, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'long-ton'), getUnitDef(cat, 'lb')), 2240, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 't'), getUnitDef(cat, 'kg')), 1000, 1e-12);
  });

  it('converts exact Volume NIST SP 811 identities', () => {
    const cat = getCategoryDef('volume');
    assertClose(convertValue(1, cat, getUnitDef(cat, 'gal-us'), getUnitDef(cat, 'L')), 3.785411784, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'gal-us'), getUnitDef(cat, 'in3')), 231, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'gal-us'), getUnitDef(cat, 'fl-oz-us')), 128, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'gal-us'), getUnitDef(cat, 'qt-us')), 4, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'gal-us'), getUnitDef(cat, 'pt-us')), 8, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'gal-us'), getUnitDef(cat, 'cup-us')), 16, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'tbsp'), getUnitDef(cat, 'tsp')), 3, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'gal-uk'), getUnitDef(cat, 'L')), 4.54609, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'ft3'), getUnitDef(cat, 'm3')), 0.028316846592, 1e-12);
  });

  it('converts exact Pressure NIST SP 811 identities', () => {
    const cat = getCategoryDef('pressure');
    assertClose(convertValue(1, cat, getUnitDef(cat, 'atm'), getUnitDef(cat, 'kPa')), 101.325, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'atm'), getUnitDef(cat, 'mmHg')), 760, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'atm'), getUnitDef(cat, 'psi')), 14.6959487755, 1e-9);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'bar'), getUnitDef(cat, 'kPa')), 100, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'mbar'), getUnitDef(cat, 'Pa')), 100, 1e-12);
    assertClose(convertValue(1, cat, getUnitDef(cat, 'psi'), getUnitDef(cat, 'Pa')), 6894.757293168, 1e-9);
  });

  it('converts exact Energy, Power, and Speed identities', () => {
    const energy = getCategoryDef('energy');
    assertClose(convertValue(1, energy, getUnitDef(energy, 'kWh'), getUnitDef(energy, 'MJ')), 3.6, 1e-12);
    assertClose(convertValue(1, energy, getUnitDef(energy, 'kcal'), getUnitDef(energy, 'J')), 4184, 1e-12);
    assertClose(convertValue(1, energy, getUnitDef(energy, 'BTU'), getUnitDef(energy, 'J')), 1055.05585262, 1e-12);
    assertClose(convertValue(1, energy, getUnitDef(energy, 'eV'), getUnitDef(energy, 'J')), 1.602176634e-19, 1e-12);
    assertClose(convertValue(1, energy, getUnitDef(energy, 'kWh'), getUnitDef(energy, 'BTU')), 3412.14163313, 1e-8);

    const power = getCategoryDef('power');
    assertClose(convertValue(1, power, getUnitDef(power, 'hp-mech'), getUnitDef(power, 'W')), 745.699871582, 1e-9);
    assertClose(convertValue(1, power, getUnitDef(power, 'hp-metric'), getUnitDef(power, 'W')), 735.49875, 1e-12);
    assertClose(convertValue(1, power, getUnitDef(power, 'hp-mech'), getUnitDef(power, 'ft-lbf-s')), 550, 1e-12);

    const speed = getCategoryDef('speed');
    assertClose(convertValue(60, speed, getUnitDef(speed, 'mph'), getUnitDef(speed, 'km-h')), 96.56064, 1e-12);
    assertClose(convertValue(1, speed, getUnitDef(speed, 'knot'), getUnitDef(speed, 'km-h')), 1.852, 1e-12);
    assertClose(convertValue(1, speed, getUnitDef(speed, 'Mach'), getUnitDef(speed, 'm-s')), 343, 1e-12);
  });

  it('converts Temperature accurately across °C, °F, K, °R', () => {
    const temp = getCategoryDef('temperature');
    const C = getUnitDef(temp, 'C');
    const F = getUnitDef(temp, 'F');
    const K = getUnitDef(temp, 'K');
    const R = getUnitDef(temp, 'R');

    assertClose(convertValue(0, temp, C, F), 32, 1e-12);
    assertClose(convertValue(100, temp, C, F), 212, 1e-12);
    assertClose(convertValue(-40, temp, C, F), -40, 1e-12);
    assertClose(convertValue(0, temp, C, K), 273.15, 1e-12);
    assertClose(convertValue(0, temp, K, R), 0, 1e-12);
    assertClose(convertValue(0, temp, C, R), 491.67, 1e-12);
    assertClose(convertValue(-459.67, temp, F, K), 0, 1e-9);
    assert.equal(getConversionFactor(temp, C, F), null);
    assert.equal(getTemperatureFormula('C', 'F'), '°F = (°C × 9/5) + 32');
    assert.equal(getTemperatureFormula('K', 'C'), '°C = K − 273.15');
  });

  it('maintains round-trip precision across every unit pair in every category', () => {
    for (const cat of CATEGORIES) {
      const sample = cat.id === 'temperature' ? 37 : 12.345;
      for (const u1 of cat.units) {
        for (const u2 of cat.units) {
          const forward = convertValue(sample, cat, u1, u2);
          const back = convertValue(forward, cat, u2, u1);
          assertClose(back, sample, 1e-9, `Round-trip failed for ${cat.id}: ${u1.id} -> ${u2.id}`);
        }
      }
    }
  });
});

describe('Engineering Unit Converter Suite — Validation, Formatting & Exports', () => {
  it('validates empty, malformed, out-of-range, and below-absolute-zero inputs', () => {
    const length = getCategoryDef('length');
    const meter = getUnitDef(length, 'm');
    assert.deepEqual(validateInput('   ', length, meter), { ok: false, code: 'empty' });
    assert.deepEqual(validateInput('abc', length, meter), { ok: false, code: 'invalid-number' });
    assert.deepEqual(validateInput('NaN', length, meter), { ok: false, code: 'invalid-number' });
    assert.deepEqual(validateInput('Infinity', length, meter), { ok: false, code: 'invalid-number' });
    assert.deepEqual(validateInput('1e25', length, meter), { ok: false, code: 'out-of-range' });
    assert.deepEqual(validateInput('2.5e3', length, meter), { ok: true, value: 2500 });

    const temp = getCategoryDef('temperature');
    assert.deepEqual(validateInput('-273.16', temp, getUnitDef(temp, 'C')), {
      ok: false,
      code: 'below-absolute-zero',
    });
    assert.deepEqual(validateInput('-273.15', temp, getUnitDef(temp, 'C')), {
      ok: true,
      value: -273.15,
    });
    assert.deepEqual(validateInput('-460', temp, getUnitDef(temp, 'F')), {
      ok: false,
      code: 'below-absolute-zero',
    });
    assert.deepEqual(validateInput('-0.01', temp, getUnitDef(temp, 'K')), {
      ok: false,
      code: 'below-absolute-zero',
    });
    assert.deepEqual(validateInput('-1', temp, getUnitDef(temp, 'R')), {
      ok: false,
      code: 'below-absolute-zero',
    });
  });

  it('formats significant digits, scientific notation, and negative zero cleanly', () => {
    assert.equal(clampSigDigits(1), 2);
    assert.equal(clampSigDigits(15), 10);
    assert.equal(formatEngineeringValue(0, 6, false), '0');
    assert.equal(formatEngineeringValue(-0, 6, false), '0');
    assert.equal(formatEngineeringValue(1234.5678, 5, false), '1234.6');
    assert.equal(formatEngineeringValue(1234.5678, 4, true), '1.235e+3');
    assert.equal(formatEngineeringValue(1.602176634e-19, 6, false), '1.60218e-19');
    assert.equal(formatExactPowerLabel(1.602176634e-19), '1.6022×10^-19');
  });

  it('computes sorted log-scale items for multiplicative categories and empty for affine', () => {
    const torque = getCategoryDef('torque');
    const items = computeLogScaleItems(torque, 'Nm', 'lbf-ft');
    assert.equal(items.length, torque.units.length);
    for (let i = 1; i < items.length; i++) {
      assert.ok(items[i].log10Factor >= items[i - 1].log10Factor);
    }
    assert.equal(items[0].normalized, 0);
    assert.equal(items[items.length - 1].normalized, 1);
    assert.ok(items.some((x) => x.isFrom && x.id === 'Nm'));
    assert.ok(items.some((x) => x.isTo && x.id === 'lbf-ft'));
    assert.ok(items.some((x) => x.isBase && x.id === 'Nm'));

    assert.deepEqual(computeLogScaleItems(getCategoryDef('temperature'), 'C', 'F'), []);
  });

  it('builds matrix rows, CSV with proper quoting, and plain text output', () => {
    const torque = getCategoryDef('torque');
    const rows = convertAllInCategory(100, torque, getUnitDef(torque, 'Nm'), 6, false);
    assert.equal(rows.length, 8);

    const csv = buildMatrixCsv(
      'Torque',
      'N·m',
      '100',
      {
        unit: 'Unit',
        symbol: 'Symbol',
        value: 'Value',
        factor: 'Factor',
        system: 'System',
      },
      [
        {
          name: 'Newton-meter, SI',
          symbol: 'N·m',
          formatted: '100',
          factorFormatted: '1',
          systemLabel: 'SI',
        },
      ],
    );
    assert.ok(csv.startsWith('Unit,Symbol,Value,Factor,System\r\n'));
    assert.ok(csv.includes('"Newton-meter, SI",N·m,100,1,SI\r\n'));

    const plain = buildMatrixPlainText('Torque (100 N·m)', [
      { symbol: 'N·m', formatted: '100' },
      { symbol: 'lbf·ft', formatted: '73.7562' },
    ]);
    assert.equal(plain, 'Torque (100 N·m)\n100 N·m\n73.7562 lbf·ft');
  });
});
