import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWheelWedgePath,
  classifyVoltageSafety,
  findStandardResistor,
  formatQuantity,
  formatWattageLabel,
  OHMS_WHEEL_WEDGES,
  parseNumericInput,
  parseResistorToken,
  recommendWattageRating,
  scaleToBase,
  solveLedResistor,
  solveOhmsLaw,
  solveResistorNetwork,
  type QuantityKey,
} from '../src/apps/ohms-law-calculator/ohms.ts';

function approxEqual(actual: number, expected: number, relTol = 1e-6, absTol = 1e-9): void {
  const diff = Math.abs(actual - expected);
  const limit = Math.max(absTol, Math.abs(expected) * relTol);
  assert.ok(diff <= limit, `Expected ${actual} to be within ${limit} of ${expected} (diff=${diff})`);
}

test('worked example: 12 V and 240 Ω gives 50 mA, 0.6 W, and ≥ 1 W resistor rating', () => {
  const res = solveOhmsLaw('V', 12, 'R', 240);
  if (!res.ok) assert.fail(res.error);

  const s = res.solution;
  approxEqual(s.voltage, 12);
  approxEqual(s.current, 0.05);
  approxEqual(s.resistance, 240);
  approxEqual(s.power, 0.6);
  approxEqual(s.conductance, 1 / 240);
  approxEqual(s.deratedPower, 0.96);
  assert.equal(s.recommendedWattage, 1);
  assert.equal(s.wattageExceedsStandard, false);
  assert.equal(s.safetyLevel, 'safe');
  assert.equal(s.highPowerWarning, false);

  assert.equal(formatQuantity(s.current, 'A', 3).display, '50 mA');
  assert.equal(formatQuantity(s.power, 'W', 3).display, '600 mW');
  assert.equal(formatQuantity(s.conductance, 'S', 3).display, '4.167 mS');

  assert.deepEqual(s.primaryFormulas, ['I_VR', 'P_VR']);
  assert.deepEqual(s.checkFormulas, ['V_IR', 'R_VI']);
  assert.equal(s.steps.length, 4);
});

test('all 6 input pairs solve consistently in both argument orders and highlight 4 quadrants', () => {
  // Ground truth: V=24, I=0.2, R=120, P=4.8
  const truth: Record<QuantityKey, number> = { V: 24, I: 0.2, R: 120, P: 4.8 };
  const pairs: readonly (readonly [QuantityKey, QuantityKey])[] = [
    ['V', 'I'],
    ['V', 'R'],
    ['V', 'P'],
    ['I', 'R'],
    ['I', 'P'],
    ['R', 'P'],
  ];

  for (const [a, b] of pairs) {
    for (const [q1, q2] of [
      [a, b],
      [b, a],
    ] as const) {
      const res = solveOhmsLaw(q1, truth[q1], q2, truth[q2]);
      if (!res.ok) assert.fail(`${q1},${q2}: ${res.error}`);
      const s = res.solution;
      approxEqual(s.voltage, truth.V);
      approxEqual(s.current, truth.I);
      approxEqual(s.resistance, truth.R);
      approxEqual(s.power, truth.P);

      const highlightedTargets = new Set<string>();
      const allFour = [...s.primaryFormulas, ...s.checkFormulas];
      assert.equal(new Set(allFour).size, 4);
      for (const id of allFour) {
        const wedge = OHMS_WHEEL_WEDGES.find((w) => w.id === id);
        assert.ok(wedge, `Missing wedge ${id}`);
        highlightedTargets.add(wedge.target);
      }
      assert.deepEqual(Array.from(highlightedTargets).sort(), ['I', 'P', 'R', 'V']);
    }
  }
});

test('SI prefix presets: USB 5V/500mA, Heater 120V/1500W, Pull-up 3.3V/10kΩ, and 1µA/1MΩ', () => {
  const usb = solveOhmsLaw('V', scaleToBase(5, ''), 'I', scaleToBase(500, 'm'));
  if (!usb.ok) assert.fail(usb.error);
  approxEqual(usb.solution.resistance, 10);
  approxEqual(usb.solution.power, 2.5);
  assert.equal(usb.solution.recommendedWattage, 5); // 2.5 * 1.6 = 4.0 -> 5 W

  const heater = solveOhmsLaw('V', 120, 'P', 1500);
  if (!heater.ok) assert.fail(heater.error);
  approxEqual(heater.solution.current, 12.5);
  approxEqual(heater.solution.resistance, 9.6);
  assert.equal(heater.solution.safetyLevel, 'cautionAc');
  assert.equal(heater.solution.highPowerWarning, true);
  assert.equal(heater.solution.wattageExceedsStandard, true);

  const pullup = solveOhmsLaw('V', 3.3, 'R', scaleToBase(10, 'k'));
  if (!pullup.ok) assert.fail(pullup.error);
  approxEqual(pullup.solution.current, 0.00033);
  assert.equal(formatQuantity(pullup.solution.current, 'A', 3).display, '330 µA');
  assert.equal(pullup.solution.recommendedWattage, 0.125);

  const tiny = solveOhmsLaw('I', scaleToBase(1, 'u'), 'R', scaleToBase(1, 'M'));
  if (!tiny.ok) assert.fail(tiny.error);
  approxEqual(tiny.solution.voltage, 1);
  approxEqual(tiny.solution.power, 1e-6);
});

test('voltage safety classification and wattage rating helpers', () => {
  assert.equal(classifyVoltageSafety(50), 'safe');
  assert.equal(classifyVoltageSafety(50.1), 'cautionAc');
  assert.equal(classifyVoltageSafety(120), 'cautionAc');
  assert.equal(classifyVoltageSafety(120.1), 'dangerDc');
  assert.equal(classifyVoltageSafety(230), 'dangerDc');

  const r1 = recommendWattageRating(0.15);
  approxEqual(r1.deratedPower, 0.24);
  assert.equal(r1.recommendedWattage, 0.25);
  assert.equal(formatWattageLabel(r1.recommendedWattage), '1/4 W (0.25 W)');

  const rOver = recommendWattageRating(80);
  assert.equal(rOver.wattageExceedsStandard, true);
  assert.equal(rOver.recommendedWattage, 100);
});

test('solveOhmsLaw error paths', () => {
  const same = solveOhmsLaw('V', 12, 'V', 5);
  assert.equal(same.ok, false);
  if (!same.ok) assert.equal(same.error, 'sameQuantity');

  const zero = solveOhmsLaw('V', 0, 'R', 100);
  assert.equal(zero.ok, false);
  if (!zero.ok) assert.equal(zero.error, 'nonPositive');

  const neg = solveOhmsLaw('I', -1, 'R', 100);
  assert.equal(neg.ok, false);
  if (!neg.ok) assert.equal(neg.error, 'nonPositive');

  const huge = solveOhmsLaw('V', 1e15, 'R', 10);
  assert.equal(huge.ok, false);
  if (!huge.ok) assert.equal(huge.error, 'outOfBounds');

  const nan = solveOhmsLaw('V', Number.NaN, 'R', 10);
  assert.equal(nan.ok, false);
  if (!nan.ok) assert.equal(nan.error, 'invalidNumber');
});

test('E12 and E24 standard resistor matching', () => {
  const exact160 = findStandardResistor(160, 'E24');
  assert.equal(exact160.nearest, 160);
  assert.equal(exact160.nextHigher, 160);
  assert.equal(exact160.nextLower, 160);

  const e12For160 = findStandardResistor(160, 'E12');
  assert.equal(e12For160.nextLower, 150);
  assert.equal(e12For160.nextHigher, 180);
  assert.equal(e12For160.nearest, 150);

  const s790 = findStandardResistor(790, 'E24');
  assert.equal(s790.nextLower, 750);
  assert.equal(s790.nextHigher, 820);
  assert.equal(s790.nearest, 820);
});

test('LED series resistor finder: single red LED and 3 blue LEDs in series', () => {
  const red = solveLedResistor(5, 1.8, 20, 1);
  if (!red.ok) assert.fail(red.error);
  approxEqual(red.solution.resistorVoltage, 3.2);
  approxEqual(red.solution.exactResistanceOhms, 160);
  approxEqual(red.solution.exactPowerW, 0.064);
  approxEqual(red.solution.efficiencyRatio, 0.36);
  assert.equal(red.solution.maxLedsInSeries, 2);
  assert.equal(red.solution.e24Safe.resistanceOhms, 160);
  approxEqual(red.solution.e24Safe.actualCurrentMa, 20);
  assert.equal(red.solution.e12Safe.resistanceOhms, 180);
  approxEqual(red.solution.e12Safe.actualCurrentMa, (3.2 / 180) * 1000);
  assert.equal(red.solution.e24Safe.recommendedWattage, 0.125);

  const tripleBlue = solveLedResistor(12, 3.2, 20, 3);
  if (!tripleBlue.ok) assert.fail(tripleBlue.error);
  approxEqual(tripleBlue.solution.totalVf, 9.6);
  approxEqual(tripleBlue.solution.resistorVoltage, 2.4);
  approxEqual(tripleBlue.solution.exactResistanceOhms, 120);
  assert.equal(tripleBlue.solution.e12Safe.resistanceOhms, 120);
  assert.equal(tripleBlue.solution.e24Safe.resistanceOhms, 120);
  assert.equal(tripleBlue.solution.maxLedsInSeries, 3);
});

test('LED series resistor error paths', () => {
  const lowSupply = solveLedResistor(5, 1.8, 20, 3);
  assert.equal(lowSupply.ok, false);
  if (!lowSupply.ok) assert.equal(lowSupply.error, 'insufficientSupply');

  const badCount = solveLedResistor(12, 2, 20, 1.5);
  assert.equal(badCount.ok, false);
  if (!badCount.ok) assert.equal(badCount.error, 'invalidLedCount');

  const zeroCount = solveLedResistor(12, 2, 20, 0);
  assert.equal(zeroCount.ok, false);
  if (!zeroCount.ok) assert.equal(zeroCount.error, 'invalidLedCount');

  const zeroIf = solveLedResistor(12, 2, 0, 1);
  assert.equal(zeroIf.ok, false);
  if (!zeroIf.ok) assert.equal(zeroIf.error, 'nonPositive');
});

test('series & parallel resistor network solver and SI suffix parsing', () => {
  assert.equal(parseResistorToken('4.7k'), 4700);
  assert.equal(parseResistorToken('2.2 kΩ'), 2200);
  assert.equal(parseResistorToken('1M'), 1_000_000);
  approxEqual(parseResistorToken('470m') ?? Number.NaN, 0.47);
  assert.equal(parseResistorToken('100ohm'), 100);
  assert.equal(parseResistorToken('abc'), null);

  const net = solveResistorNetwork('100, 220, 470');
  if (!net.ok) assert.fail(net.error);
  const s = net.solution;
  approxEqual(s.seriesOhms, 790);
  approxEqual(s.parallelOhms, 1 / (1 / 100 + 1 / 220 + 1 / 470));
  assert.equal(s.seriesE24.nearest, 820);
  assert.equal(s.parallelE24.nearest, 62);
  assert.equal(s.parallelE12.nearest, 56);

  let vSum = 0;
  let iSum = 0;
  for (const b of s.resistors) {
    vSum += b.seriesVoltageShare;
    iSum += b.parallelCurrentShare;
  }
  approxEqual(vSum, 1);
  approxEqual(iSum, 1);

  const equal = solveResistorNetwork('1k; 1k');
  if (!equal.ok) assert.fail(equal.error);
  approxEqual(equal.solution.seriesOhms, 2000);
  approxEqual(equal.solution.parallelOhms, 500);
});

test('resistor network error paths', () => {
  const empty = solveResistorNetwork('   , ; ');
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'emptyNetwork');

  const badToken = solveResistorNetwork('100, foo, 470');
  assert.equal(badToken.ok, false);
  if (!badToken.ok) assert.equal(badToken.error, 'invalidResistorValue');

  const nonPos = solveResistorNetwork('100, -50');
  assert.equal(nonPos.ok, false);
  if (!nonPos.ok) assert.equal(nonPos.error, 'nonPositive');

  const tooManyList: string[] = [];
  for (let i = 0; i < 21; i += 1) {
    tooManyList.push('100');
  }
  const tooMany = solveResistorNetwork(tooManyList.join(', '));
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.error, 'tooManyResistors');
});

test('numeric input parser and SVG wheel path builder', () => {
  assert.equal(parseNumericInput('12.5'), 12.5);
  assert.equal(parseNumericInput('12,5'), 12.5);
  assert.equal(parseNumericInput('1,500'), 1500);
  assert.equal(parseNumericInput('1,500.25'), 1500.25);
  assert.equal(parseNumericInput('−3.3'), -3.3);
  assert.equal(parseNumericInput(''), null);
  assert.equal(parseNumericInput('12V'), null);

  assert.equal(OHMS_WHEEL_WEDGES.length, 12);
  for (const w of OHMS_WHEEL_WEDGES) {
    const path = buildWheelWedgePath(180, 180, 92, 166, w.startDeg, w.endDeg);
    assert.ok(path.startsWith('M ') && path.endsWith(' Z'));
    assert.ok(!path.includes('NaN'));
  }
});
