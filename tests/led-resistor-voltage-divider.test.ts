import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  analyzeVoltageDivider,
  encode4BandColorCode,
  formatCurrentMa,
  formatPowerMw,
  formatResistance,
  formatWattageLabel,
  LED_PRESETS,
  matchStandardResistor,
  parseNumericInput,
  recommendWattage,
  scaleResistance,
  solveDividerE24Pairs,
  solveLedCircuit,
} from '../src/apps/led-resistor-voltage-divider/circuits.ts';

function assertClose(actual: number, expected: number, tolerance = 1e-4, message?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    message ?? `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

describe('LED Series Resistor Calculator', () => {
  it('computes exact worked example: 5V red LED (1.8V) at 20mA', () => {
    const res = solveLedCircuit({
      topology: 'single',
      wiring: 'perString',
      supplyVoltageV: 5,
      forwardVoltageV: 1.8,
      targetCurrentMa: 20,
      ledsPerString: 1,
      parallelStrings: 1,
    });
    if (!res.ok) assert.fail(res.error);

    const s = res.solution;
    assertClose(s.resistorVoltageV, 3.2);
    assertClose(s.exactResistanceOhms, 160);
    assertClose(s.idealEfficiencyRatio, 0.36);
    assert.equal(s.maxLedsInSeries, 2);
    assert.equal(s.sharedResistorWarning, false);

    // E24 exact match: 160Ω, 20mA, 64mW, 2× derated = 128mW -> 1/4W
    assert.equal(s.e24Safe.resistanceOhms, 160);
    assert.equal(s.e24Nearest.resistanceOhms, 160);
    assertClose(s.e24Safe.ledCurrentMa, 20);
    assertClose(s.e24Safe.resistorPowerMw, 64);
    assertClose(s.e24Safe.deratedPowerW, 0.128);
    assert.equal(s.e24Safe.recommendedWattageW, 0.25);
    assert.equal(formatWattageLabel(s.e24Safe.recommendedWattageW), '1/4 W');

    // E12 safe match: 180Ω, 17.78mA, 56.89mW, 2× derated = 113.78mW -> 1/8W
    assert.equal(s.e12Safe.resistanceOhms, 180);
    assertClose(s.e12Safe.ledCurrentMa, (3.2 / 180) * 1000, 1e-3);
    assertClose(s.e12Safe.resistorPowerMw, (3.2 * 3.2 / 180) * 1000, 1e-2);
    assert.equal(s.e12Safe.recommendedWattageW, 0.125);
    assert.equal(formatWattageLabel(s.e12Safe.recommendedWattageW), '1/8 W');

    // E12 nearest to 160Ω is 150Ω (closer logarithmically than 180Ω: ln(160/150)=0.0645 < ln(180/160)=0.1178)
    assert.equal(s.e12Nearest.resistanceOhms, 150);
  });

  it('computes series string math accurately (3× blue 3.2V LEDs on 12V at 20mA)', () => {
    const res = solveLedCircuit({
      topology: 'series',
      wiring: 'perString',
      supplyVoltageV: 12,
      forwardVoltageV: 3.2,
      targetCurrentMa: 20,
      ledsPerString: 3,
      parallelStrings: 1,
    });
    if (!res.ok) assert.fail(res.error);

    const s = res.solution;
    assertClose(s.stringForwardVoltageV, 9.6);
    assertClose(s.resistorVoltageV, 2.4);
    assertClose(s.exactResistanceOhms, 120);
    assertClose(s.idealEfficiencyRatio, 0.8);
    assert.equal(s.e12Safe.resistanceOhms, 120);
    assert.equal(s.e24Safe.resistanceOhms, 120);
    assert.equal(s.totalLeds, 3);
    assert.equal(s.resistorCount, 1);
  });

  it('computes parallel strings with per-string resistors vs shared resistor', () => {
    const perString = solveLedCircuit({
      topology: 'parallel',
      wiring: 'perString',
      supplyVoltageV: 12,
      forwardVoltageV: 3.0,
      targetCurrentMa: 20,
      ledsPerString: 2,
      parallelStrings: 3,
    });
    if (!perString.ok) assert.fail(perString.error);

    assert.equal(perString.solution.totalLeds, 6);
    assert.equal(perString.solution.resistorCount, 3);
    assert.equal(perString.solution.sharedResistorWarning, false);
    assertClose(perString.solution.exactResistanceOhms, 300); // (12 - 6) / 0.02
    assertClose(perString.solution.idealTotalCurrentMa, 60);
    assertClose(perString.solution.e24Safe.totalResistorPowerMw, 120 * 3); // 3 × 6V × 20mA
    assertClose(perString.solution.e24Safe.totalLedPowerMw, 6 * 60); // 360mW
    assertClose(perString.solution.e24Safe.efficiencyRatio, 0.5);

    const shared = solveLedCircuit({
      topology: 'parallel',
      wiring: 'shared',
      supplyVoltageV: 12,
      forwardVoltageV: 3.0,
      targetCurrentMa: 20,
      ledsPerString: 2,
      parallelStrings: 3,
    });
    if (!shared.ok) assert.fail(shared.error);

    assert.equal(shared.solution.resistorCount, 1);
    assert.equal(shared.solution.sharedResistorWarning, true);
    assertClose(shared.solution.exactResistanceOhms, 100); // (12 - 6) / 0.06
    assertClose(shared.solution.idealResistorPowerMw, 360); // 6V × 60mA in 1 resistor
    assertClose(shared.solution.e24Safe.ledCurrentMa, 20);
    assertClose(shared.solution.e24Safe.totalCurrentMa, 60);
    // 360mW × 2 = 0.72W -> recommends 1W resistor
    assert.equal(shared.solution.e24Safe.recommendedWattageW, 1);
  });

  it('rejects insufficient supply voltage and invalid bounds', () => {
    const lowVs = solveLedCircuit({
      topology: 'series',
      wiring: 'perString',
      supplyVoltageV: 5,
      forwardVoltageV: 2.0,
      targetCurrentMa: 20,
      ledsPerString: 3,
      parallelStrings: 1,
    });
    assert.deepEqual(lowVs, { ok: false, error: 'insufficientSupply' });

    const equalVs = solveLedCircuit({
      topology: 'single',
      wiring: 'perString',
      supplyVoltageV: 3.2,
      forwardVoltageV: 3.2,
      targetCurrentMa: 20,
      ledsPerString: 1,
      parallelStrings: 1,
    });
    assert.deepEqual(equalVs, { ok: false, error: 'insufficientSupply' });

    const badCount = solveLedCircuit({
      topology: 'series',
      wiring: 'perString',
      supplyVoltageV: 12,
      forwardVoltageV: 1.8,
      targetCurrentMa: 20,
      ledsPerString: 0,
      parallelStrings: 1,
    });
    assert.deepEqual(badCount, { ok: false, error: 'invalidLedCount' });

    const badStrings = solveLedCircuit({
      topology: 'parallel',
      wiring: 'perString',
      supplyVoltageV: 12,
      forwardVoltageV: 1.8,
      targetCurrentMa: 20,
      ledsPerString: 1,
      parallelStrings: 25,
    });
    assert.deepEqual(badStrings, { ok: false, error: 'invalidStringCount' });

    const negative = solveLedCircuit({
      topology: 'single',
      wiring: 'perString',
      supplyVoltageV: -5,
      forwardVoltageV: 1.8,
      targetCurrentMa: 20,
      ledsPerString: 1,
      parallelStrings: 1,
    });
    assert.deepEqual(negative, { ok: false, error: 'nonPositive' });

    const tooHighV = solveLedCircuit({
      topology: 'single',
      wiring: 'perString',
      supplyVoltageV: 1500,
      forwardVoltageV: 1.8,
      targetCurrentMa: 20,
      ledsPerString: 1,
      parallelStrings: 1,
    });
    assert.deepEqual(tooHighV, { ok: false, error: 'outOfBounds' });
  });

  it('includes all 9 expected LED chemistry presets', () => {
    const ids = LED_PRESETS.map((p) => p.id);
    assert.deepEqual(ids, [
      'red',
      'amber',
      'yellowGreen',
      'pureGreen',
      'blue',
      'white',
      'warmWhite',
      'uv',
      'ir',
    ]);
  });
});

describe('4-Band Resistor Color Code & E12/E24 Matcher', () => {
  it('encodes 160Ω (5%) and 180Ω (10%) accurately', () => {
    const c160 = encode4BandColorCode(160, 5);
    assert.ok(c160 !== null);
    assert.deepEqual(
      c160.bands.map((b) => b.id),
      ['brown', 'blue', 'brown', 'gold'],
    );

    const c180 = encode4BandColorCode(180, 10);
    assert.ok(c180 !== null);
    assert.deepEqual(
      c180.bands.map((b) => b.id),
      ['brown', 'grey', 'brown', 'silver'],
    );
  });

  it('encodes sub-10Ω, sub-1Ω, kΩ, MΩ, and carry rounding cases', () => {
    const c4r7 = encode4BandColorCode(4.7, 5);
    assert.ok(c4r7 !== null);
    assert.deepEqual(
      c4r7.bands.map((b) => b.id),
      ['yellow', 'violet', 'gold', 'gold'],
    );

    const c0r47 = encode4BandColorCode(0.47, 5);
    assert.ok(c0r47 !== null);
    assert.deepEqual(
      c0r47.bands.map((b) => b.id),
      ['yellow', 'violet', 'silver', 'gold'],
    );

    const c10k = encode4BandColorCode(10_000, 1);
    assert.ok(c10k !== null);
    assert.deepEqual(
      c10k.bands.map((b) => b.id),
      ['brown', 'black', 'orange', 'brown'],
    );

    const c999 = encode4BandColorCode(999, 5);
    assert.ok(c999 !== null);
    assert.equal(c999.roundedOhms, 1000);
    assert.deepEqual(
      c999.bands.map((b) => b.id),
      ['brown', 'black', 'red', 'gold'],
    );

    assert.equal(encode4BandColorCode(0, 5), null);
    assert.equal(encode4BandColorCode(-100, 5), null);
  });

  it('matches standard E12/E24 resistors and wattage derating', () => {
    const m = matchStandardResistor(160, 'E24');
    assert.equal(m.safeOhms, 160);
    assert.equal(m.nearestOhms, 160);

    const m2 = matchStandardResistor(2000, 'E12');
    assert.equal(m2.safeOhms, 2200);
    assert.equal(m2.nearestOhms, 2200);

    const wLow = recommendWattage(0.05); // 2× = 0.1W -> 1/8W
    assert.equal(wLow.recommendedWattageW, 0.125);
    assert.equal(wLow.exceedsStandardRating, false);

    const wOver = recommendWattage(3.0); // 2× = 6W > 5W
    assert.equal(wOver.recommendedWattageW, 5);
    assert.equal(wOver.exceedsStandardRating, true);
  });
});

describe('Voltage Divider Analyzer & E24 Solver', () => {
  it('computes exact unloaded and loaded sag for 5V / 10k / 20k with 100k load', () => {
    const res = analyzeVoltageDivider({
      vinV: 5,
      r1Ohms: 10_000,
      r2Ohms: 20_000,
      loadOhms: 100_000,
    });
    if (!res.ok) assert.fail(res.error);

    const s = res.solution;
    assertClose(s.unloadedVoutV, 10 / 3, 1e-5);
    assertClose(s.ratio, 2 / 3, 1e-5);
    assertClose(s.theveninOhms, 20_000 / 3, 1e-2);
    assertClose(s.quiescentCurrentMa, 5 / 30, 1e-5); // 0.1667 mA
    assert.ok(s.loaded !== null);

    // Exact analytical result: Vout_loaded = 3.125 V, sag = -6.25% (-1/16)
    assertClose(s.loaded.loadedVoutV, 3.125, 1e-5);
    assertClose(s.loaded.sagErrorRatio, -0.0625, 1e-5);
    assertClose(s.loaded.sagMagnitudeRatio, 0.0625, 1e-5);
    assertClose(s.loaded.sagVolts, 10 / 3 - 3.125, 1e-5);
    assertClose(s.loaded.stiffnessRatio, 15, 1e-5);
    assertClose(s.loaded.loadCurrentMa, 0.03125, 1e-6);
  });

  it('finds accurate E24 resistor pairs for 5V -> 3.3V and 12V -> 5V', () => {
    const res = solveDividerE24Pairs({
      vinV: 5,
      targetVoutV: 3.3,
      rangeId: 'mid',
      limit: 6,
    });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.candidates.length, 6);
    const best = res.candidates[0];
    assert.ok(best.absErrorRatio < 0.005, `Best pair error too high: ${best.absErrorRatio}`);
    assertClose(res.vinV * (best.r2Ohms / (best.r1Ohms + best.r2Ohms)), best.actualVoutV, 1e-6);

    const res12 = solveDividerE24Pairs({
      vinV: 12,
      targetVoutV: 5,
      rangeId: 'mid',
      limit: 5,
    });
    if (!res12.ok) assert.fail(res12.error);
    assert.equal(res12.candidates[0].r1Ohms, 18_000);
    assert.equal(res12.candidates[0].r2Ohms, 13_000);
    assertClose(res12.candidates[0].actualVoutV, (12 * 13) / 31, 1e-5);
    assert.ok(res12.candidates[0].absErrorRatio < 0.007);
    // Candidates must be non-decreasing in error (outside 0.01% tie window)
    for (let i = 1; i < res12.candidates.length; i += 1) {
      assert.ok(
        res12.candidates[i].absErrorRatio + 0.00011 >= res12.candidates[i - 1].absErrorRatio,
      );
    }
  });

  it('rejects invalid voltage divider inputs', () => {
    assert.deepEqual(
      solveDividerE24Pairs({ vinV: 5, targetVoutV: 5, rangeId: 'mid' }),
      { ok: false, error: 'voutOutOfRange' },
    );
    assert.deepEqual(
      solveDividerE24Pairs({ vinV: 5, targetVoutV: 6.2, rangeId: 'mid' }),
      { ok: false, error: 'voutOutOfRange' },
    );
    assert.deepEqual(
      analyzeVoltageDivider({ vinV: 5, r1Ohms: 1000, r2Ohms: 1000, loadOhms: -50 }),
      { ok: false, error: 'invalidLoadResistance' },
    );
    assert.deepEqual(
      analyzeVoltageDivider({ vinV: 0, r1Ohms: 1000, r2Ohms: 1000, loadOhms: null }),
      { ok: false, error: 'nonPositive' },
    );
  });

  it('parses inputs and formats units cleanly', () => {
    assert.equal(parseNumericInput(' 3,3 '), 3.3);
    assert.equal(parseNumericInput(''), null);
    assert.equal(parseNumericInput('abc'), null);
    assert.equal(scaleResistance(4.7, 'k'), 4700);
    assert.equal(formatResistance(160), '160 Ω');
    assert.equal(formatResistance(4700), '4.7 kΩ');
    assert.equal(formatResistance(1_500_000), '1.5 MΩ');
    assert.equal(formatCurrentMa(0.1667), '166.7 µA');
    assert.equal(formatCurrentMa(20), '20 mA');
    assert.equal(formatPowerMw(64), '64 mW');
    assert.equal(formatPowerMw(1500), '1.5 W');
  });
});
