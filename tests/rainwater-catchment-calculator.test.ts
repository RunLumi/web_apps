import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMonthlyCsv,
  calculateDownpipeTier,
  calculateRainwater,
  calculateSingleCatchmentLiters,
  calculateSingleCatchmentUsGal,
  CLIMATE_CURVES,
  convertArea,
  convertDepth,
  convertVolume,
  DEFAULT_RAINWATER_INPUT,
  distributeAnnualRainfall,
  LITERS_PER_US_GAL,
  type ClimateCurveId,
  type RainwaterInput,
} from '../src/apps/rainwater-catchment-calculator/rainwater.ts';

function assertAlmostEqual(actual: number, expected: number, eps = 1e-6, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${msg ? msg + ': ' : ''}expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test('exact imperial catchment physics: 1,000 ft² × 1 in × 0.90 = 561.04 US gal', () => {
  const gal = calculateSingleCatchmentUsGal(1000, 1, 0.9);
  assertAlmostEqual(gal, 561.038961038961, 1e-6);
  assert.equal(gal.toFixed(2), '561.04');
});

test('exact metric catchment physics: 100 m² × 10 mm × 0.95 = 950 L', () => {
  const liters = calculateSingleCatchmentLiters(100, 10, 0.95);
  assertAlmostEqual(liters, 950, 1e-9);
});

test('sloped area converts to horizontal plan area via cos(pitch)', () => {
  const slopedInput: RainwaterInput = {
    ...DEFAULT_RAINWATER_INPUT,
    areaMode: 'sloped',
    roofArea: 200,
    roofPitchDeg: 60, // cos(60°) = 0.5 exactly
  };
  const planInput: RainwaterInput = {
    ...DEFAULT_RAINWATER_INPUT,
    areaMode: 'plan',
    roofArea: 100,
  };
  const sloped = calculateRainwater(slopedInput);
  const plan = calculateRainwater(planInput);
  assert.equal(sloped.ok, true);
  assert.equal(plan.ok, true);
  if (!sloped.ok || !plan.ok) return;

  assertAlmostEqual(sloped.data.planAreaM2, 100, 1e-9);
  assertAlmostEqual(sloped.data.grossAnnual.liters, plan.data.grossAnnual.liters, 1e-6);
  assertAlmostEqual(sloped.data.netAnnualHarvest.liters, plan.data.netAnnualHarvest.liters, 1e-6);
  assertAlmostEqual(sloped.data.peakStorm.flowLPerMin, plan.data.peakStorm.flowLPerMin, 1e-6);
});

test('default worked example matches exact documented figures', () => {
  const res = calculateRainwater(DEFAULT_RAINWATER_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const d = res.data;
  assertAlmostEqual(d.planAreaM2, 120, 1e-9);
  assertAlmostEqual(d.runoffCoeff, 0.95, 1e-9);
  assertAlmostEqual(d.annualRainfallMm, 1000, 1e-9);
  assertAlmostEqual(d.grossAnnual.liters, 114000, 1e-6);
  assertAlmostEqual(d.grossAnnual.cubicMeters, 114, 1e-6);
  assertAlmostEqual(d.firstFlush.perEventL, 36, 1e-6);
  assertAlmostEqual(d.firstFlushAnnualLoss.liters, 1296, 1e-6);
  assertAlmostEqual(d.netAnnualHarvest.liters, 112704, 1e-6);
  assertAlmostEqual(d.annualDemand.liters, 102000, 1e-6);
  assertAlmostEqual(d.annualUsed.liters, 71882, 1e-6);
  assertAlmostEqual(d.annualOverflow.liters, 40822, 1e-6);
  assertAlmostEqual(d.annualDeficit.liters, 30118, 1e-6);
  assert.equal((d.selfSufficiency * 100).toFixed(1), '70.5');
  assertAlmostEqual(d.optimalTank.liters, 7500, 1e-6);
  assert.equal((d.optimalTankSelfSufficiency * 100).toFixed(1), '72.9');
  assertAlmostEqual(d.peakStorm.flowLPerMin, 95, 1e-6);
  assert.equal(d.peakStorm.downpipeTier, 'pipe_75');
});

test('all four climate seasonality curves sum to 1.000 exactly', () => {
  for (const [id, curve] of Object.entries(CLIMATE_CURVES)) {
    assert.equal(curve.length, 12, `${id} must have 12 months`);
    const sum = curve.reduce((a, b) => a + b, 0);
    assertAlmostEqual(sum, 1.0, 1e-9, `${id} sum`);
  }
});

test('12-month mass balance invariant holds across all climates and initial fill levels', () => {
  const curves: Exclude<ClimateCurveId, 'custom'>[] = [
    'temperate',
    'monsoon',
    'mediterranean',
    'semi_arid',
  ];

  for (const curve of curves) {
    for (const initialPct of [0, 35, 100]) {
      const input: RainwaterInput = {
        ...DEFAULT_RAINWATER_INPUT,
        climateCurve: curve,
        monthlyRainfall: distributeAnnualRainfall(1150, curve),
        initialTankPercent: initialPct,
      };
      const res = calculateRainwater(input);
      assert.equal(res.ok, true);
      if (!res.ok) continue;

      const cap = res.data.tankCapacity.liters;
      let prevEnd = cap * (initialPct / 100);
      for (const m of res.data.months) {
        assertAlmostEqual(m.startTankL, prevEnd, 1e-6, `${curve} m${m.monthIndex} start`);
        assertAlmostEqual(
          m.grossHarvestL - m.firstFlushLossL,
          m.netHarvestL,
          1e-6,
          `${curve} m${m.monthIndex} net`,
        );
        assertAlmostEqual(
          m.startTankL + m.netHarvestL - m.usedL - m.overflowL,
          m.endTankL,
          1e-6,
          `${curve} m${m.monthIndex} balance`,
        );
        assertAlmostEqual(
          m.usedL + m.deficitL,
          m.demandL,
          1e-6,
          `${curve} m${m.monthIndex} demand`,
        );
        assert.ok(m.endTankL >= -1e-9 && m.endTankL <= cap + 1e-9, 'endTank in [0, capacity]');
        prevEnd = m.endTankL;
      }

      // Annual aggregate mass balance
      const initL = cap * (initialPct / 100);
      assertAlmostEqual(
        initL + res.data.netAnnualHarvest.liters - res.data.annualUsed.liters - res.data.annualOverflow.liters,
        prevEnd,
        1e-5,
        `${curve} annual balance`,
      );
    }
  }
});

test('first-flush diverter caps at gross harvest in very light rain and skips dry months', () => {
  const input: RainwaterInput = {
    ...DEFAULT_RAINWATER_INPUT,
    climateCurve: 'custom',
    monthlyRainfall: [0, 0.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    firstFlushPreset: 'heavy',
    firstFlushEventsPerMonth: 5,
  };
  const res = calculateRainwater(input);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  // Month 0: dry -> zero loss
  assert.equal(res.data.months[0].firstFlushLossL, 0);
  assert.equal(res.data.months[0].netHarvestL, 0);

  // Month 1: gross = 120 * 0.1 * 0.95 = 11.4 L < 48*5 = 240 L -> loss capped at 11.4 L
  assertAlmostEqual(res.data.months[1].grossHarvestL, 11.4, 1e-9);
  assertAlmostEqual(res.data.months[1].firstFlushLossL, 11.4, 1e-9);
  assertAlmostEqual(res.data.months[1].netHarvestL, 0, 1e-9);
});

test('optimal tank curve self-sufficiency is monotonically non-decreasing', () => {
  const res = calculateRainwater(DEFAULT_RAINWATER_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  for (let i = 1; i < res.data.tankCurve.length; i++) {
    assert.ok(
      res.data.tankCurve[i].selfSufficiency + 1e-9 >= res.data.tankCurve[i - 1].selfSufficiency,
      'self-sufficiency must not decrease with larger tank',
    );
  }
  assert.ok(res.data.optimalTankSelfSufficiency >= res.data.maxAchievableSelfSufficiency * 0.95 - 1e-9);
});

test('peak storm flow and downpipe tier boundaries are consistent', () => {
  assert.equal(calculateDownpipeTier(60), 'pipe_50');
  assert.equal(calculateDownpipeTier(60.1), 'pipe_75');
  assert.equal(calculateDownpipeTier(150), 'pipe_75');
  assert.equal(calculateDownpipeTier(150.1), 'pipe_100');
  assert.equal(calculateDownpipeTier(300), 'pipe_100');
  assert.equal(calculateDownpipeTier(300.1), 'pipe_2x100');
  assert.equal(calculateDownpipeTier(500), 'pipe_2x100');
  assert.equal(calculateDownpipeTier(500.1), 'pipe_150');

  // Verify imperial and metric match for the same physical roof & storm
  const m = calculateRainwater(DEFAULT_RAINWATER_INPUT);
  assert.equal(m.ok, true);
  if (!m.ok) return;

  const impInput: RainwaterInput = {
    ...DEFAULT_RAINWATER_INPUT,
    units: 'imperial',
    roofArea: convertArea(DEFAULT_RAINWATER_INPUT.roofArea, 'metric', 'imperial'),
    annualRainfall: convertDepth(DEFAULT_RAINWATER_INPUT.annualRainfall, 'metric', 'imperial'),
    monthlyRainfall: DEFAULT_RAINWATER_INPUT.monthlyRainfall.map((r) =>
      convertDepth(r, 'metric', 'imperial'),
    ),
    tankCapacity: convertVolume(DEFAULT_RAINWATER_INPUT.tankCapacity, 'metric', 'imperial'),
    stormIntensity: convertDepth(DEFAULT_RAINWATER_INPUT.stormIntensity, 'metric', 'imperial'),
    demand: {
      garden: convertVolume(DEFAULT_RAINWATER_INPUT.demand.garden, 'metric', 'imperial'),
      toilet: convertVolume(DEFAULT_RAINWATER_INPUT.demand.toilet, 'metric', 'imperial'),
      laundry: convertVolume(DEFAULT_RAINWATER_INPUT.demand.laundry, 'metric', 'imperial'),
      carWash: convertVolume(DEFAULT_RAINWATER_INPUT.demand.carWash, 'metric', 'imperial'),
      custom: convertVolume(DEFAULT_RAINWATER_INPUT.demand.custom, 'metric', 'imperial'),
    },
  };
  const imp = calculateRainwater(impInput);
  assert.equal(imp.ok, true);
  if (!imp.ok) return;

  assertAlmostEqual(m.data.peakStorm.flowLPerMin, imp.data.peakStorm.flowLPerMin, 1e-6);
  assertAlmostEqual(
    m.data.peakStorm.flowLPerMin / LITERS_PER_US_GAL,
    imp.data.peakStorm.flowGpm,
    1e-6,
  );
  assertAlmostEqual(m.data.netAnnualHarvest.liters, imp.data.netAnnualHarvest.liters, 1e-3);
  assertAlmostEqual(m.data.selfSufficiency, imp.data.selfSufficiency, 1e-6);
});

test('custom runoff coefficient and green roof material coefficients apply correctly', () => {
  const green = calculateRainwater({
    ...DEFAULT_RAINWATER_INPUT,
    roofMaterial: 'green_roof',
  });
  assert.equal(green.ok, true);
  if (!green.ok) return;
  assertAlmostEqual(green.data.runoffCoeff, 0.4, 1e-9);
  assertAlmostEqual(green.data.grossAnnual.liters, 120 * 1000 * 0.4, 1e-6);

  const custom = calculateRainwater({
    ...DEFAULT_RAINWATER_INPUT,
    roofMaterial: 'custom',
    customRunoffCoeff: 0.72,
  });
  assert.equal(custom.ok, true);
  if (!custom.ok) return;
  assertAlmostEqual(custom.data.runoffCoeff, 0.72, 1e-9);
  assertAlmostEqual(custom.data.grossAnnual.liters, 120 * 1000 * 0.72, 1e-6);
});

test('CSV export includes header, 12 months, total row, and escapes quotes/commas', () => {
  const res = calculateRainwater(DEFAULT_RAINWATER_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const csv = buildMonthlyCsv(
    res.data,
    {
      headers: ['Month', 'Rain, mm', 'Gross', 'FF', 'Net', 'Demand', 'Used', 'Overflow', 'Backup', 'End'],
      monthNames: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      totalLabel: 'Total "Year"',
    },
    'metric',
  );
  const lines = csv.split('\n');
  assert.equal(lines.length, 14);
  assert.ok(lines[0].includes('"Rain, mm"'));
  assert.ok(lines[1].startsWith('Jan,'));
  assert.ok(lines[13].startsWith('"Total ""Year""",'));
});

test('validation rejects invalid and out-of-bounds inputs cleanly', () => {
  assert.deepEqual(
    calculateRainwater({ ...DEFAULT_RAINWATER_INPUT, roofArea: 0 }),
    { ok: false, error: 'invalid_roof_area' },
  );
  assert.deepEqual(
    calculateRainwater({ ...DEFAULT_RAINWATER_INPUT, roofArea: 100_000 }),
    { ok: false, error: 'roof_area_too_large' },
  );
  assert.deepEqual(
    calculateRainwater({ ...DEFAULT_RAINWATER_INPUT, areaMode: 'sloped', roofPitchDeg: 80 }),
    { ok: false, error: 'invalid_pitch' },
  );
  assert.deepEqual(
    calculateRainwater({ ...DEFAULT_RAINWATER_INPUT, roofMaterial: 'custom', customRunoffCoeff: 1.2 }),
    { ok: false, error: 'invalid_runoff_coeff' },
  );
  assert.deepEqual(
    calculateRainwater({ ...DEFAULT_RAINWATER_INPUT, monthlyRainfall: [10, 20] }),
    { ok: false, error: 'invalid_monthly_rainfall' },
  );
  assert.deepEqual(
    calculateRainwater({
      ...DEFAULT_RAINWATER_INPUT,
      monthlyRainfall: [-5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    }),
    { ok: false, error: 'invalid_monthly_rainfall' },
  );
  assert.deepEqual(
    calculateRainwater({ ...DEFAULT_RAINWATER_INPUT, firstFlushEventsPerMonth: 20 }),
    { ok: false, error: 'invalid_first_flush_events' },
  );
  assert.deepEqual(
    calculateRainwater({ ...DEFAULT_RAINWATER_INPUT, tankCapacity: 0 }),
    { ok: false, error: 'invalid_tank_capacity' },
  );
  assert.deepEqual(
    calculateRainwater({ ...DEFAULT_RAINWATER_INPUT, initialTankPercent: 110 }),
    { ok: false, error: 'invalid_initial_fill' },
  );
  assert.deepEqual(
    calculateRainwater({ ...DEFAULT_RAINWATER_INPUT, stormIntensity: -10 }),
    { ok: false, error: 'invalid_storm_intensity' },
  );
  assert.deepEqual(
    calculateRainwater({
      ...DEFAULT_RAINWATER_INPUT,
      demand: { ...DEFAULT_RAINWATER_INPUT.demand, garden: -1 },
    }),
    { ok: false, error: 'invalid_demand' },
  );
});
