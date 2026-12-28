import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateOneRm,
  estimateSingleFormula,
  FORMULA_IDS,
  fromKg,
  getPlateStep,
  KG_TO_LB,
  oneRmToCsv,
  parseDecimalField,
  roundToIncrement,
  switchFieldUnit,
  toKg,
  type FormulaId,
  type TrainingGoalId,
} from '../src/apps/one-rep-max-calculator/onerm.ts';

const close = (actual: number, expected: number, tolerance = 0.05) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
};

test('reps === 1 returns exact lifted weight for all 7 formulas and average', () => {
  const res = calculateOneRm({ weight: 140, reps: 1, unit: 'kg' });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.isExactOneRep, true);
  assert.equal(res.value.highRepsWarning, false);
  assert.equal(res.value.formulas.length, 7);

  for (const formula of res.value.formulas) {
    assert.equal(formula.raw, 140, `Expected ${formula.id} to return 140 for 1 rep`);
    assert.equal(formula.rounded, 140);
    close(formula.pctOfAverage, 100, 1e-9);
  }
  assert.equal(res.value.averageRaw, 140);
  assert.equal(res.value.selectedRaw, 140);
});

test('100 kg × 5 reps matches exact established formula outputs and average', () => {
  const res = calculateOneRm({ weight: 100, reps: 5, unit: 'kg' });
  if (!res.ok) assert.fail(res.error);

  const byId = Object.fromEntries(res.value.formulas.map((f) => [f.id, f.raw])) as Record<
    FormulaId,
    number
  >;

  close(byId.epley, 116.6667, 0.01);
  close(byId.brzycki, 112.5, 0.01);
  close(byId.lombardi, 117.4619, 0.01);
  close(byId.mayhew, 119.0107, 0.01);
  close(byId.oconner, 112.5, 0.01);
  close(byId.wathan, 116.5825, 0.01);
  close(byId.lander, 113.7089, 0.01);

  const manualAvg =
    (byId.epley +
      byId.brzycki +
      byId.lombardi +
      byId.mayhew +
      byId.oconner +
      byId.wathan +
      byId.lander) /
    7;
  close(res.value.averageRaw, manualAvg, 1e-9);
  close(res.value.averageRaw, 115.49, 0.02);
  assert.equal(res.value.primaryFormula, 'epley');
  close(res.value.selectedRaw, byId.epley, 1e-9);
});

test('primaryFormula selector drives percentage table and selected stat', () => {
  const brzycki = calculateOneRm({
    weight: 100,
    reps: 5,
    unit: 'kg',
    primaryFormula: 'brzycki',
  });
  if (!brzycki.ok) assert.fail(brzycki.error);

  close(brzycki.value.selectedRaw, 112.5, 0.01);
  const row80 = brzycki.value.percentageTable.find((r) => r.pct === 80);
  assert.ok(row80);
  close(row80.rawWeight, 90.0, 0.01);

  const avg = calculateOneRm({
    weight: 100,
    reps: 5,
    unit: 'kg',
    primaryFormula: 'average',
  });
  if (!avg.ok) assert.fail(avg.error);
  close(avg.value.selectedRaw, avg.value.averageRaw, 1e-9);
});

test('percentage table covers 100% down to 50% in 5% increments with rep ranges and goals', () => {
  const res = calculateOneRm({ weight: 100, reps: 5, unit: 'kg' });
  if (!res.ok) assert.fail(res.error);

  const expectedPcts = [100, 95, 90, 85, 80, 75, 70, 65, 60, 55, 50];
  assert.deepEqual(
    res.value.percentageTable.map((r) => r.pct),
    expectedPcts,
  );

  // Check worked example values for Epley (116.6667 kg)
  const row85 = res.value.percentageTable.find((r) => r.pct === 85);
  const row75 = res.value.percentageTable.find((r) => r.pct === 75);
  assert.ok(row85 && row75);
  close(row85.rawWeight, 99.1667, 0.02);
  close(row75.rawWeight, 87.5, 0.01);
  assert.equal(row85.goal, 'strength');
  assert.equal(row75.goal, 'hypertrophy');
});

test('kg and lb calculations are strictly proportional across all formulas', () => {
  const kgRes = calculateOneRm({ weight: 100, reps: 5, unit: 'kg', bodyweight: 75 });
  const lbRes = calculateOneRm({
    weight: 100 * KG_TO_LB,
    reps: 5,
    unit: 'lb',
    bodyweight: 75 * KG_TO_LB,
  });
  if (!kgRes.ok) assert.fail(kgRes.error);
  if (!lbRes.ok) assert.fail(lbRes.error);

  close(fromKg(kgRes.value.selectedRaw, 'lb'), lbRes.value.selectedRaw, 0.001);
  close(toKg(lbRes.value.selectedRaw, 'lb'), kgRes.value.selectedRaw, 0.001);
  assert.ok(kgRes.value.selectedBwRatio !== null && lbRes.value.selectedBwRatio !== null);
  close(kgRes.value.selectedBwRatio, lbRes.value.selectedBwRatio, 1e-6);
  close(kgRes.value.selectedBwRatio, 116.6667 / 75, 0.001);
});

test('barbell plate rounding snaps cleanly for 2.5 kg and 5 lb steps', () => {
  assert.equal(getPlateStep('exact', 'kg'), 0);
  assert.equal(getPlateStep('micro', 'kg'), 1.25);
  assert.equal(getPlateStep('standard', 'kg'), 2.5);
  assert.equal(getPlateStep('large', 'kg'), 5);
  assert.equal(getPlateStep('micro', 'lb'), 2.5);
  assert.equal(getPlateStep('standard', 'lb'), 5);
  assert.equal(getPlateStep('large', 'lb'), 10);

  assert.equal(roundToIncrement(116.6667, 2.5), 117.5);
  assert.equal(roundToIncrement(112.5, 2.5), 112.5);
  assert.equal(roundToIncrement(257.2, 5), 255);
  assert.equal(roundToIncrement(257.6, 5), 260);

  const res = calculateOneRm({
    weight: 100,
    reps: 5,
    unit: 'kg',
    roundingMode: 'standard',
  });
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.value.plateStep, 2.5);
  assert.equal(res.value.selectedRounded, 117.5);
  const brzycki = res.value.formulas.find((f) => f.id === 'brzycki');
  assert.ok(brzycki);
  assert.equal(brzycki.rounded, 112.5);
  for (const row of res.value.percentageTable) {
    assert.equal(row.roundedWeight % 2.5, 0);
  }
});

test('high reps warning triggers strictly when reps > 10', () => {
  const ten = calculateOneRm({ weight: 80, reps: 10, unit: 'kg' });
  const eleven = calculateOneRm({ weight: 80, reps: 11, unit: 'kg' });
  if (!ten.ok) assert.fail(ten.error);
  if (!eleven.ok) assert.fail(eleven.error);

  assert.equal(ten.value.highRepsWarning, false);
  assert.equal(eleven.value.highRepsWarning, true);
});

test('validation rejects invalid bounds cleanly via discriminated union', () => {
  const negWeight = calculateOneRm({ weight: -50, reps: 5, unit: 'kg' });
  assert.equal(negWeight.ok, false);
  if (!negWeight.ok) assert.equal(negWeight.error, 'weight_required');

  const zeroWeight = calculateOneRm({ weight: 0, reps: 5, unit: 'kg' });
  assert.equal(zeroWeight.ok, false);
  if (!zeroWeight.ok) assert.equal(zeroWeight.error, 'weight_required');

  const nanWeight = calculateOneRm({ weight: Number.NaN, reps: 5, unit: 'kg' });
  assert.equal(nanWeight.ok, false);
  if (!nanWeight.ok) assert.equal(nanWeight.error, 'weight_required');

  const hugeWeight = calculateOneRm({ weight: 1500, reps: 5, unit: 'kg' });
  assert.equal(hugeWeight.ok, false);
  if (!hugeWeight.ok) assert.equal(hugeWeight.error, 'weight_range');

  const zeroReps = calculateOneRm({ weight: 100, reps: 0, unit: 'kg' });
  assert.equal(zeroReps.ok, false);
  if (!zeroReps.ok) assert.equal(zeroReps.error, 'reps_range');

  const reps37 = calculateOneRm({ weight: 100, reps: 37, unit: 'kg' });
  assert.equal(reps37.ok, false);
  if (!reps37.ok) assert.equal(reps37.error, 'reps_range');

  const reps21 = calculateOneRm({ weight: 100, reps: 21, unit: 'kg' });
  assert.equal(reps21.ok, false);
  if (!reps21.ok) assert.equal(reps21.error, 'reps_range');

  const floatReps = calculateOneRm({ weight: 100, reps: 5.5, unit: 'kg' });
  assert.equal(floatReps.ok, false);
  if (!floatReps.ok) assert.equal(floatReps.error, 'reps_integer');

  const badBw = calculateOneRm({ weight: 100, reps: 5, unit: 'kg', bodyweight: -10 });
  assert.equal(badBw.ok, false);
  if (!badBw.ok) assert.equal(badBw.error, 'bodyweight_invalid');

  const tinyBw = calculateOneRm({ weight: 100, reps: 5, unit: 'kg', bodyweight: 10 });
  assert.equal(tinyBw.ok, false);
  if (!tinyBw.ok) assert.equal(tinyBw.error, 'bodyweight_range');
});

test('estimateSingleFormula stays finite across all valid reps 1..20', () => {
  for (const id of FORMULA_IDS) {
    for (let reps = 1; reps <= 20; reps += 1) {
      const value = estimateSingleFormula(id, 100, reps);
      assert.ok(Number.isFinite(value) && value >= 100, `${id} failed for reps=${reps}`);
    }
  }
});

test('CSV export includes both formula comparison and training percentage tables with escaping', () => {
  const res = calculateOneRm({ weight: 100, reps: 5, unit: 'kg', bodyweight: 75 });
  if (!res.ok) assert.fail(res.error);

  const formulaNames: Record<FormulaId, string> = {
    epley: 'Epley',
    brzycki: 'Brzycki',
    lombardi: 'Lombardi',
    mayhew: 'Mayhew, et al.',
    oconner: "O'Conner",
    wathan: 'Wathan',
    lander: 'Lander',
  };

  const goalNames: Record<TrainingGoalId, string> = {
    peak: 'Peak',
    maxStrength: 'Max Strength',
    strength: 'Strength',
    strengthHypertrophy: 'Strength & Hypertrophy',
    hypertrophy: 'Hypertrophy',
    hypertrophyEndurance: 'Hypertrophy & Endurance',
    powerEndurance: 'Power / Endurance',
    warmUpEndurance: 'Warm-up / Endurance',
  };

  const csv = oneRmToCsv(res.value, {
    sectionFormulas: '7-formula comparison',
    colFormula: 'Formula',
    colEquation: 'Equation',
    colEstimated1rm: 'Estimated 1RM',
    colBwRatio: 'BW ratio',
    sectionPercentages: 'Training percentage table',
    colPercent: '% of 1RM',
    colWeight: 'Working weight',
    colTypicalReps: 'Typical reps',
    colGoal: 'Training goal',
    averageLabel: 'Average (all 7)',
    formulaNames,
    goalNames,
    unitLabel: 'kg',
    notApplicable: '—',
    bwSuffix: '× BW',
  });

  assert.match(csv, /7-formula comparison/);
  assert.match(csv, /"Mayhew, et al\."/);
  assert.match(csv, /Epley,.*116\.7,1\.56× BW/);
  assert.match(csv, /Brzycki,.*112\.5,1\.50× BW/);
  assert.match(csv, /Average \(all 7\),—,\s*115\.5,1\.54× BW/);
  assert.match(csv, /Training percentage table/);
  assert.match(csv, /100%,116\.7,1,Peak/);
  assert.match(csv, /85%,99\.2,5–6,Strength/);
  assert.match(csv, /50%,58\.3,20\+,Warm-up \/ Endurance/);
});

test('reps === 1 keeps the average exact for decimal weights (no "-0.0%" vs. avg)', () => {
  // Summing seven copies of these weights and dividing by 7 drifts by a few ulps,
  // which the page printed as "-0.0%" or left the average below the lifted weight.
  for (let tenths = 10; tenths <= 10000; tenths += 1) {
    const weight = tenths / 10;
    const res = calculateOneRm({ weight, reps: 1, unit: 'kg' });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.averageRaw, weight, `average for ${weight}`);
    assert.equal(res.value.formulas[0].pctOfAverage, 100, `vs. avg for ${weight}`);
  }
});

test('CSV export follows the locale layout: ";" delimiter with decimal commas', () => {
  const res = calculateOneRm({ weight: 100, reps: 5, unit: 'kg', bodyweight: 75 });
  if (!res.ok) assert.fail(res.error);
  const names = new Proxy({}, { get: (_, key) => String(key) }) as never;
  const labels = {
    sectionFormulas: 'Formulas',
    colFormula: 'Formula',
    colEquation: 'Equation',
    colEstimated1rm: '1RM',
    colBwRatio: 'Ratio',
    sectionPercentages: 'Table',
    colPercent: '%',
    colWeight: 'Weight',
    colTypicalReps: 'Reps',
    colGoal: 'Goal; target',
    averageLabel: 'Average',
    formulaNames: names,
    goalNames: names,
    unitLabel: 'kg',
    notApplicable: '—',
    bwSuffix: '× BW',
  };

  const csv = oneRmToCsv(res.value, labels, { delimiter: ';', decimal: ',' });
  assert.match(csv, /^epley;w × \(1 \+ r \/ 30\);116,7;1,56× BW$/m);
  assert.match(csv, /^Average;—;115,5;1,54× BW$/m);
  assert.match(csv, /^85%;99,2;5–6;strength$/m);
  assert.match(csv, /"Goal; target"/);

  // The default layout is unchanged.
  assert.match(oneRmToCsv(res.value, labels), /^85%,99\.2,5–6,strength$/m);
});

test('switching the unit and back restores the typed value', () => {
  for (const [from, to] of [
    ['lb', 'kg'],
    ['kg', 'lb'],
  ] as const) {
    for (let value = 5; value <= 2000; value += 0.5) {
      const there = switchFieldUnit(String(value), from, to);
      const back = switchFieldUnit(there.text, to, from, there.memo);
      assert.equal(back.text, String(value), `${value} ${from}`);
      assert.equal(switchFieldUnit(back.text, from, to, back.memo).text, there.text);
    }
  }
});

test('an edited field is converted afresh, and unusable text is left alone', () => {
  const there = switchFieldUnit('135', 'lb', 'kg');
  assert.equal(there.text, '61.2');
  assert.equal(switchFieldUnit('62', 'kg', 'lb', there.memo).text, '136.7');
  assert.equal(switchFieldUnit('61.2', 'kg', 'kg', there.memo).text, '61.2');
  for (const raw of ['', 'abc', '0', '-5']) {
    assert.deepEqual(switchFieldUnit(raw, 'kg', 'lb', there.memo), { text: raw });
  }
});

test('weight fields accept a decimal comma and leave point input unchanged', () => {
  for (const decimal of ['.', ','] as const) {
    assert.equal(parseDecimalField('102,5', decimal), 102.5);
    assert.equal(parseDecimalField(' 102.5 ', decimal), 102.5);
    assert.equal(parseDecimalField('100,', decimal), 100);
    for (const raw of ['', '1,2,3', '1.000,5', '1,000.5', '-1,5', ',', 'abc']) {
      assert.ok(Number.isNaN(parseDecimalField(raw, decimal)), `${decimal} "${raw}"`);
    }
  }
});

test('a comma before three digits is a decimal only where the locale uses decimal commas', () => {
  assert.equal(parseDecimalField('1,000', ','), 1);
  assert.ok(Number.isNaN(parseDecimalField('1,000', '.')));
  assert.equal(parseDecimalField('1,25', '.'), 1.25);
  assert.equal(parseDecimalField('0,125', '.'), 0.125);
});

test('a point before three digits is rejected only where the locale uses decimal commas', () => {
  assert.equal(parseDecimalField('1,5', ','), 1.5);
  assert.equal(parseDecimalField('1.5', ','), 1.5);
  assert.equal(parseDecimalField('0.125', ','), 0.125);
  assert.ok(Number.isNaN(parseDecimalField('1.000', ',')));
  assert.ok(Number.isNaN(parseDecimalField('1.000.000', ',')));
  assert.ok(Number.isNaN(parseDecimalField('1,000', '.')));
  assert.equal(parseDecimalField('1.000', '.'), 1);
});

test('switching the unit converts a comma weight and writes the locale decimal mark', () => {
  const there = switchFieldUnit('62,5', 'kg', 'lb', undefined, ',');
  assert.equal(there.text, '137,8');
  assert.equal(switchFieldUnit(there.text, 'lb', 'kg', there.memo, ',').text, '62,5');
  assert.equal(switchFieldUnit('137,8', 'lb', 'kg', undefined, ',').text, '62,5');
  assert.deepEqual(switchFieldUnit('1,000', 'kg', 'lb'), { text: '1,000' });
});
