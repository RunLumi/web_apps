import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAgeCurve,
  buildTrainingCardText,
  buildZonesCsv,
  calculateHeartRateZones,
  computeKarvonenZones,
  computeLthrZones,
  computeMaf,
  computePercentMaxHrZones,
  DEFAULT_INPUT,
  estimateMaxHrExact,
  formatZoneBpm,
  formatZonePct,
  type HeartRateInput,
  type ZoneNumber,
} from '../src/apps/heart-rate-zones-calculator/zones.ts';

test('default athlete profile matches exact worked example (age 30, RHR 55, Tanaka)', () => {
  const res = calculateHeartRateZones(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.maxHr, 187);
  assert.equal(res.data.exactMaxHr, 187);
  assert.equal(res.data.hrr, 132);
  assert.equal(res.data.lthrExceedsMaxHr, false);

  // Karvonen HRR zones
  assert.deepEqual(
    res.data.karvonen.map((z) => [z.minBpm, z.maxBpm]),
    [
      [121, 134],
      [134, 147],
      [147, 161],
      [161, 174],
      [174, 187],
    ],
  );

  // Standard % of Max HR zones
  assert.deepEqual(
    res.data.maxHrZones.map((z) => [z.minBpm, z.maxBpm]),
    [
      [94, 112],
      [112, 131],
      [131, 150],
      [150, 168],
      [168, 187],
    ],
  );

  // Z2 midpoint difference: (134+147)/2 = 140.5 vs (112+131)/2 = 121.5 -> +19 bpm
  assert.equal(res.data.comparison[1].zMidDiffBpm, 19);

  // MAF 180 (modifier 0)
  assert.deepEqual(res.data.maf, {
    baseBpm: 150,
    modifier: 0,
    maxBpm: 150,
    minBpm: 140,
  });
});

test('all 5 Max HR formulas at age 30 match published equations', () => {
  assert.equal(Math.round(estimateMaxHrExact('tanaka', 30)), 187);
  assert.equal(Math.round(estimateMaxHrExact('fox', 30)), 190);
  assert.equal(Math.round(estimateMaxHrExact('gellish', 30)), 186);
  assert.equal(estimateMaxHrExact('gulati', 30), 179.6);
  assert.equal(Math.round(estimateMaxHrExact('gulati', 30)), 180);
  assert.equal(estimateMaxHrExact('nes', 30), 191.8);
  assert.equal(Math.round(estimateMaxHrExact('nes', 30)), 192);

  const foxRes = calculateHeartRateZones({ ...DEFAULT_INPUT, formula: 'fox' });
  assert.equal(foxRes.ok, true);
  if (!foxRes.ok) return;
  assert.equal(foxRes.data.maxHr, 190);
  const foxEstimate = foxRes.data.estimates.find((e) => e.formula === 'fox');
  assert.equal(foxEstimate?.isSelected, true);
});

test('custom measured Max HR overrides formula estimates cleanly', () => {
  const customInput: HeartRateInput = {
    ...DEFAULT_INPUT,
    formula: 'custom',
    customMaxHr: 200,
    restingHr: 50,
  };
  const res = calculateHeartRateZones(customInput);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.maxHr, 200);
  assert.equal(res.data.hrr, 150);
  assert.equal(res.data.lthrSuggested, 176);
  assert.equal(res.data.estimates.every((e) => !e.isSelected), true);
  // Karvonen Z2 60-70% of 150 + 50 = 140..155
  assert.equal(res.data.karvonen[1].minBpm, 140);
  assert.equal(res.data.karvonen[1].maxBpm, 155);
});

test('Joe Friel LTHR zones for running and cycling are contiguous with no gaps', () => {
  const run = computeLthrZones(165, 55, 187, 'running');
  assert.deepEqual(
    run.map((z) => [z.minBpm, z.maxBpm]),
    [
      [55, 139],
      [140, 147],
      [148, 155],
      [156, 164],
      [165, 187],
    ],
  );
  assert.equal(run[0].isOpenLow, true);
  assert.equal(run[4].isOpenHigh, true);

  const cycle = computeLthrZones(165, 55, 187, 'cycling');
  assert.deepEqual(
    cycle.map((z) => [z.minBpm, z.maxBpm]),
    [
      [55, 133],
      [134, 147],
      [148, 153],
      [154, 164],
      [165, 187],
    ],
  );

  // Verify contiguous integer coverage across all adjacent zones
  for (let i = 0; i < 4; i++) {
    assert.equal(run[i + 1].minBpm, run[i].maxBpm + 1);
    assert.equal(cycle[i + 1].minBpm, cycle[i].maxBpm + 1);
  }
});

test('lthrExceedsMaxHr raises non-fatal flag and keeps Z5 upper bound valid', () => {
  const res = calculateHeartRateZones({
    ...DEFAULT_INPUT,
    age: 80, // Tanaka = 152 bpm
    restingHr: 60,
    lthr: 165,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.data.maxHr, 152);
  assert.equal(res.data.lthrExceedsMaxHr, true);
  assert.ok(res.data.lthrZones[4].maxBpm >= res.data.lthr);
});

test('MAF 180 handles all health modifiers cleanly', () => {
  assert.deepEqual(computeMaf(30, -10), { baseBpm: 150, modifier: -10, maxBpm: 140, minBpm: 130 });
  assert.deepEqual(computeMaf(30, -5), { baseBpm: 150, modifier: -5, maxBpm: 145, minBpm: 135 });
  assert.deepEqual(computeMaf(30, 0), { baseBpm: 150, modifier: 0, maxBpm: 150, minBpm: 140 });
  assert.deepEqual(computeMaf(30, 5), { baseBpm: 150, modifier: 5, maxBpm: 155, minBpm: 145 });
  assert.equal(computeMaf(100, -10).maxBpm, 70);
  assert.equal(computeMaf(100, -10).minBpm, 60);
});

test('buildAgeCurve spans 20 to 80 in 5-year steps', () => {
  const curve = buildAgeCurve();
  assert.equal(curve.length, 13);
  assert.equal(curve[0].age, 20);
  assert.equal(curve[curve.length - 1].age, 80);
  assert.equal(curve[0].fox, 200);
  assert.equal(curve[0].tanaka, 194);
  assert.ok(curve[0].tanaka > curve[curve.length - 1].tanaka);
});

test('validation rejects invalid, non-finite, and out-of-range inputs', () => {
  const cases: { patch: Partial<HeartRateInput>; error: string }[] = [
    { patch: { age: Number.NaN }, error: 'invalidNumber' },
    { patch: { restingHr: Number.POSITIVE_INFINITY }, error: 'invalidNumber' },
    { patch: { lthr: Number.NaN }, error: 'invalidNumber' },
    { patch: { formula: 'custom', customMaxHr: Number.NaN }, error: 'invalidNumber' },
    { patch: { age: 11 }, error: 'ageRange' },
    { patch: { age: 101 }, error: 'ageRange' },
    { patch: { age: 30.5 }, error: 'ageRange' },
    { patch: { restingHr: 29 }, error: 'restingHrRange' },
    { patch: { restingHr: 121 }, error: 'restingHrRange' },
    { patch: { formula: 'custom', customMaxHr: 99 }, error: 'customMaxHrRange' },
    { patch: { formula: 'custom', customMaxHr: 241 }, error: 'customMaxHrRange' },
    { patch: { formula: 'custom', customMaxHr: 110, restingHr: 95 }, error: 'restingHrExceedsMax' },
    { patch: { age: 100, formula: 'gulati', restingHr: 110 }, error: 'restingHrExceedsMax' },
    { patch: { lthr: 79 }, error: 'lthrRange' },
    { patch: { lthr: 221 }, error: 'lthrRange' },
    { patch: { restingHr: 95, lthr: 90 }, error: 'lthrBelowResting' },
  ];

  for (const { patch, error } of cases) {
    const res = calculateHeartRateZones({ ...DEFAULT_INPUT, ...patch });
    assert.equal(res.ok, false, `Expected error ${error} for ${JSON.stringify(patch)}`);
    if (!res.ok) {
      assert.equal(res.error, error);
    }
  }
});

test('formatting, CSV export, and training card helpers produce expected output', () => {
  const k = computeKarvonenZones(187, 55);
  const m = computePercentMaxHrZones(187);
  assert.equal(formatZonePct(k[1]), '60–70%');
  assert.equal(formatZoneBpm(k[1], 'bpm'), '134–147 bpm');
  assert.equal(formatZoneBpm(m[1], 'bpm'), '112–131 bpm');

  const res = calculateHeartRateZones(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const zoneNames: Record<ZoneNumber, string> = {
    1: 'Recovery',
    2: 'Aerobic Base',
    3: 'Tempo',
    4: 'Threshold',
    5: 'VO2 / Peak',
  };
  const csv = buildZonesCsv(res.data, {
    zone: 'Zone',
    zoneName: 'Name',
    karvonenBpm: 'Karvonen BPM',
    karvonenPct: 'Karvonen %',
    maxHrBpm: 'Max HR BPM',
    maxHrPct: 'Max HR %',
    lthrBpm: 'LTHR BPM',
    lthrPct: 'LTHR %',
    rpe: 'RPE',
    fuel: 'Fuel',
    workout: 'Workout',
    bpmUnit: 'bpm',
    zoneNames,
    zoneRpe: { 1: '2', 2: '3–4', 3: '5–6', 4: '7–8', 5: '9–10' },
    zoneFuel: { 1: 'Fat', 2: 'Fat, carbs', 3: 'Mixed', 4: 'Carbs', 5: 'ATP' },
    zoneWorkouts: { 1: 'Easy', 2: 'Long', 3: 'Tempo', 4: 'Thresh', 5: 'VO2' },
  });
  const lines = csv.split('\n');
  assert.equal(lines.length, 6);
  assert.ok(lines[2].includes('134–147 bpm'));
  assert.ok(lines[2].includes('"Fat, carbs"'));

  const card = buildTrainingCardText(res.data, 'karvonen', {
    title: 'Heart Rate Training Zones',
    ageLabel: 'Age',
    maxHrLabel: 'Max HR',
    rhrLabel: 'Resting HR',
    hrrLabel: 'HRR',
    lthrLabel: 'LTHR',
    mafLabel: 'MAF 180',
    methodName: 'Karvonen (HRR)',
    bpmUnit: 'bpm',
    zoneNames,
  });
  assert.ok(card.includes('Max HR: 187 bpm'));
  assert.ok(card.includes('Z2 Aerobic Base (60–70%): 134–147 bpm'));
});
