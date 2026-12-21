import assert from 'node:assert/strict';
import test from 'node:test';
import {
  autoScaleMass,
  autoScaleMolarity,
  autoScaleVolume,
  buildSerialDilutionCsv,
  calculateDilution,
  calculateMolarity,
  calculateSerialDilution,
  calculateStockAcid,
  convertConcentrations,
  convertMass,
  convertMolarity,
  convertVolume,
  findReagent,
  LAB_REAGENTS,
} from '../src/apps/molarity-dilution-calculator/chemistry.ts';

function assertClose(actual: number, expected: number, tolerance = 1e-4, label?: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label ?? 'value'}: expected ${expected} ± ${tolerance}, got ${actual}`,
  );
}

test('reagent database contains 20+ common lab reagents with accurate IUPAC MWs', () => {
  assert.ok(LAB_REAGENTS.length >= 20, `expected >=20 reagents, got ${LAB_REAGENTS.length}`);
  const nacl = findReagent('nacl');
  assert.ok(nacl);
  assertClose(nacl.mw, 58.44, 0.01);

  const tris = findReagent('tris');
  assert.ok(tris);
  assertClose(tris.mw, 121.14, 0.01);

  const hcl = findReagent('hcl-37');
  assert.ok(hcl);
  assert.equal(hcl.isConcentratedAcid, true);
  assertClose(hcl.mw, 36.46, 0.01);
  assertClose(hcl.densityGml!, 1.19, 0.01);
  assertClose(hcl.purityPct!, 37, 0.01);
});

test('unit conversions across molarity, volume, and mass', () => {
  assertClose(convertMolarity(1, 'M', 'mM'), 1000, 1e-9);
  assertClose(convertMolarity(500, 'nM', 'uM'), 0.5, 1e-9);
  assertClose(convertMolarity(1, 'uM', 'pM'), 1e6, 1e-3);

  assertClose(convertVolume(1, 'L', 'mL'), 1000, 1e-9);
  assertClose(convertVolume(250, 'uL', 'mL'), 0.25, 1e-9);

  assertClose(convertMass(1, 'kg', 'g'), 1000, 1e-9);
  assertClose(convertMass(500, 'ug', 'mg'), 0.5, 1e-9);

  assert.deepEqual(autoScaleMolarity(0.005).unit, 'mM');
  assert.deepEqual(autoScaleMolarity(2.5e-7).unit, 'nM');
  assert.deepEqual(autoScaleVolume(0.0005).unit, 'uL');
  assert.deepEqual(autoScaleMass(0.05).unit, 'mg');
});

test('molarity mode: worked example 1.0 M NaCl in 1.0 L = 58.44 g', () => {
  const res = calculateMolarity({
    solveFor: 'mass',
    mass: 0,
    massUnit: 'g',
    molarity: 1,
    molarityUnit: 'M',
    volume: 1,
    volumeUnit: 'L',
    mw: 58.44,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assertClose(res.massG, 58.44, 1e-4);
  assertClose(res.moles, 1.0, 1e-6);
  assertClose(res.gPerL, 58.44, 1e-4);
  assertClose(res.pctWV, 5.844, 1e-4);
  assertClose(res.ppm, 58440, 1e-2);
  assertClose(res.initialDissolveVolL, 0.8, 1e-6);
});

test('molarity mode solves for molarity, volume, and molecular weight', () => {
  const solveC = calculateMolarity({
    solveFor: 'molarity',
    mass: 58.44,
    massUnit: 'g',
    molarity: 0,
    molarityUnit: 'mM',
    volume: 500,
    volumeUnit: 'mL',
    mw: 58.44,
  });
  assert.equal(solveC.ok, true);
  if (solveC.ok) {
    assertClose(solveC.molarityM, 2.0, 1e-5);
    assertClose(solveC.molarityInUnit, 2000, 1e-3);
  }

  const solveV = calculateMolarity({
    solveFor: 'volume',
    mass: 121.14,
    massUnit: 'mg',
    molarity: 10,
    molarityUnit: 'mM',
    volume: 0,
    volumeUnit: 'mL',
    mw: 121.14,
  });
  assert.equal(solveV.ok, true);
  if (solveV.ok) {
    assertClose(solveV.volumeInUnit, 100, 1e-4);
  }

  const solveMw = calculateMolarity({
    solveFor: 'mw',
    mass: 40,
    massUnit: 'g',
    molarity: 1,
    molarityUnit: 'M',
    volume: 1,
    volumeUnit: 'L',
    mw: 0,
  });
  assert.equal(solveMw.ok, true);
  if (solveMw.ok) {
    assertClose(solveMw.mw, 40, 1e-5);
  }
});

test('molarity mode rejects invalid and out-of-bounds inputs', () => {
  const zeroVol = calculateMolarity({
    solveFor: 'mass',
    mass: 0,
    massUnit: 'g',
    molarity: 1,
    molarityUnit: 'M',
    volume: 0,
    volumeUnit: 'L',
    mw: 58.44,
  });
  assert.equal(zeroVol.ok, false);
  if (!zeroVol.ok) assert.equal(zeroVol.error, 'invalidInput');

  const huge = calculateMolarity({
    solveFor: 'molarity',
    mass: 10000,
    massUnit: 'kg',
    molarity: 0,
    molarityUnit: 'M',
    volume: 1,
    volumeUnit: 'mL',
    mw: 10,
  });
  assert.equal(huge.ok, false);
  if (!huge.ok) assert.equal(huge.error, 'outOfBounds');
});

test('dilution mode: C1V1 = C2V2 across all 4 solved variables + acid warning', () => {
  // Worked example: 37% HCl (~12.076 M) -> 500 mL of 1.0 M HCl
  const v1Res = calculateDilution({
    solveFor: 'v1',
    c1: 12.076248,
    c1Unit: 'M',
    v1: 0,
    v1Unit: 'mL',
    c2: 1,
    c2Unit: 'M',
    v2: 500,
    v2Unit: 'mL',
    isAcid: true,
  });
  assert.equal(v1Res.ok, true);
  if (v1Res.ok) {
    assertClose(v1Res.v1InUnit, 41.4036, 1e-2);
    assertClose(v1Res.diluentL * 1000, 458.5964, 1e-2);
    assertClose(v1Res.dilutionFactor, 12.0762, 1e-2);
    assert.equal(v1Res.acidWarning, true);
  }

  // Solve C1, C2, V2
  const c1Res = calculateDilution({
    solveFor: 'c1',
    c1: 0,
    c1Unit: 'M',
    v1: 10,
    v1Unit: 'mL',
    c2: 100,
    c2Unit: 'mM',
    v2: 1,
    v2Unit: 'L',
  });
  assert.equal(c1Res.ok, true);
  if (c1Res.ok) assertClose(c1Res.c1InUnit, 10, 1e-5);

  const c2Res = calculateDilution({
    solveFor: 'c2',
    c1: 10,
    c1Unit: 'M',
    v1: 25,
    v1Unit: 'mL',
    c2: 0,
    c2Unit: 'mM',
    v2: 500,
    v2Unit: 'mL',
  });
  assert.equal(c2Res.ok, true);
  if (c2Res.ok) assertClose(c2Res.c2InUnit, 500, 1e-5);

  const v2Res = calculateDilution({
    solveFor: 'v2',
    c1: 5,
    c1Unit: 'M',
    v1: 20,
    v1Unit: 'mL',
    c2: 0.5,
    c2Unit: 'M',
    v2: 0,
    v2Unit: 'mL',
  });
  assert.equal(v2Res.ok, true);
  if (v2Res.ok) assertClose(v2Res.v2InUnit, 200, 1e-5);
});

test('dilution mode rejects C2 > C1 (impossible dilution)', () => {
  const bad = calculateDilution({
    solveFor: 'v1',
    c1: 1,
    c1Unit: 'M',
    v1: 0,
    v1Unit: 'mL',
    c2: 5,
    c2Unit: 'M',
    v2: 100,
    v2Unit: 'mL',
  });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.error, 'impossibleDilution');
});

test('serial dilution builder computes geometric decay and exact volumes', () => {
  const res = calculateSerialDilution({
    stockConc: 1,
    stockUnit: 'M',
    dilutionFactor: 10,
    tubeVolume: 9,
    tubeVolumeUnit: 'mL',
    numTubes: 5,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.steps.length, 5);
  assertClose(res.transferVolL * 1000, 1, 1e-6);
  assertClose(res.diluentVolL * 1000, 9, 1e-6);
  assertClose(res.prepVolL * 1000, 10, 1e-6);
  assertClose(res.totalStockNeededL * 1000, 1, 1e-6);
  assertClose(res.totalDiluentNeededL * 1000, 45, 1e-6);

  assert.equal(res.steps[0].sourceTube, null);
  assertClose(res.steps[0].concentrationM, 0.1, 1e-9);
  assertClose(res.steps[1].concentrationM, 0.01, 1e-9);
  assertClose(res.steps[4].concentrationM, 1e-5, 1e-12);
  assertClose(res.steps[4].cumulativeFold, 100000, 1e-6);

  // 1:2 doubling dilution check
  const dbl = calculateSerialDilution({
    stockConc: 100,
    stockUnit: 'uM',
    dilutionFactor: 2,
    tubeVolume: 1,
    tubeVolumeUnit: 'mL',
    numTubes: 4,
  });
  assert.equal(dbl.ok, true);
  if (dbl.ok) {
    assertClose(dbl.transferVolL * 1000, 1, 1e-6);
    assertClose(dbl.steps[3].concentrationM * 1e6, 6.25, 1e-6);
  }

  // Invalid factor <= 1 or tubes outside 2..12
  assert.equal(
    calculateSerialDilution({
      stockConc: 1,
      stockUnit: 'M',
      dilutionFactor: 1,
      tubeVolume: 1,
      tubeVolumeUnit: 'mL',
      numTubes: 4,
    }).ok,
    false,
  );
  assert.equal(
    calculateSerialDilution({
      stockConc: 1,
      stockUnit: 'M',
      dilutionFactor: 10,
      tubeVolume: 1,
      tubeVolumeUnit: 'mL',
      numTubes: 1,
    }).ok,
    false,
  );
  assert.equal(
    calculateSerialDilution({
      stockConc: 1,
      stockUnit: 'M',
      dilutionFactor: 10,
      tubeVolume: 1,
      tubeVolumeUnit: 'mL',
      numTubes: 15,
    }).ok,
    false,
  );
});

test('stock acid molarity: 37% HCl ≈ 12.1 M and 98% H2SO4 ≈ 18.4 M', () => {
  const hcl = calculateStockAcid({
    densityGml: 1.19,
    purityPct: 37,
    mw: 36.46,
    targetMolarity: 1,
    targetMolarityUnit: 'M',
    targetVolume: 500,
    targetVolumeUnit: 'mL',
  });
  assert.equal(hcl.ok, true);
  if (hcl.ok) {
    assertClose(hcl.molarityM, 12.0762, 1e-3);
    assertClose(hcl.gPerL, 440.3, 1e-2);
    assertClose(hcl.targetStockVolMl!, 41.4036, 1e-2);
    assertClose(hcl.targetDiluentVolMl!, 458.5964, 1e-2);
    assert.equal(hcl.impossibleTarget, false);
  }

  const h2so4 = calculateStockAcid({
    densityGml: 1.84,
    purityPct: 98,
    mw: 98.08,
  });
  assert.equal(h2so4.ok, true);
  if (h2so4.ok) {
    assertClose(h2so4.molarityM, 18.385, 0.01);
  }

  // Purity > 100% rejected
  const badPurity = calculateStockAcid({ densityGml: 1.19, purityPct: 105, mw: 36.46 });
  assert.equal(badPurity.ok, false);
});

test('concentration converter maps % w/v, % v/v, ppm, g/L, and molarity', () => {
  const fromPct = convertConcentrations({
    kind: 'pctWV',
    value: 5.844,
    mw: 58.44,
    densityGml: 1,
  });
  assert.equal(fromPct.ok, true);
  if (fromPct.ok) {
    assertClose(fromPct.molarityM, 1.0, 1e-4);
    assertClose(fromPct.gPerL, 58.44, 1e-3);
    assertClose(fromPct.ppm, 58440, 1e-1);
    assertClose(fromPct.ppb, 58440000, 10);
  }

  const fromPctVv = convertConcentrations({
    kind: 'pctVV',
    value: 70,
    mw: 46.07,
    densityGml: 0.789,
  });
  assert.equal(fromPctVv.ok, true);
  if (fromPctVv.ok) {
    // 70% v/v ethanol = 552.3 g/L -> ~11.988 M
    assertClose(fromPctVv.gPerL, 552.3, 1e-2);
    assertClose(fromPctVv.molarityM, 11.988, 1e-2);
  }

  const missingDensity = convertConcentrations({
    kind: 'pctVV',
    value: 10,
    mw: 46.07,
  });
  assert.equal(missingDensity.ok, false);
});

test('CSV export properly escapes commas and quotes', () => {
  const csv = buildSerialDilutionCsv(['Tube', 'Note'], [['1', 'Stock, "C0"']]);
  assert.equal(csv, 'Tube,Note\r\n1,"Stock, ""C0"""\r\n');
});
