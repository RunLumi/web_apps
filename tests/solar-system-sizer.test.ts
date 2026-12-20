import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOUNDS,
  buildDiagramLayout,
  buildSolarCsv,
  calculateSolarSystem,
  CHEMISTRY_SPECS,
  getPresetInput,
  MPPT_SAFETY_FACTOR,
  pickStandardSize,
  PRESET_IDS,
  recommendSystemVoltage,
  STANDARD_INVERTER_WATTS,
  STANDARD_MPPT_AMPS,
  type Appliance,
  type CsvLabels,
  type PresetId,
  type SolarInput,
} from '../src/apps/solar-system-sizer/solar.ts';

function approxEqual(actual: number, expected: number, tolerance = 0.05, label = ''): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label ? `${label}: ` : ''}expected ${expected} ± ${tolerance}, got ${actual}`,
  );
}

const SAMPLE_CSV_LABELS: CsvLabels = {
  colAppliance: 'Appliance',
  colEnabled: 'Enabled',
  colType: 'Type',
  colQty: 'Qty',
  colWatts: 'Run (W)',
  colSurgeFactor: 'Surge Factor',
  colHours: 'Hrs/day',
  colRawWh: 'Raw Wh/day',
  colAdjustedWh: 'Adjusted Wh/day',
  yes: 'Yes',
  no: 'No',
  ac: 'AC',
  dc: 'DC',
  summarySection: 'Summary',
  metric: 'Metric',
  value: 'Value',
  dailyEnergy: 'Daily energy load',
  solarArray: 'Solar array',
  panelCount: 'Recommended array',
  batteryBank: 'Battery bank',
  batteryAh: 'Nameplate battery bank',
  mpptCurrent: 'Recommended MPPT rating',
  inverterSize: 'Pure sine inverter',
  peakSurge: 'Peak AC startup surge',
};

test('worked example: default Weekend Cabin preset matches exact verified numbers', () => {
  const input: SolarInput = getPresetInput('weekend-cabin');
  const res = calculateSolarSystem(input);
  if (!res.ok) assert.fail(res.error);

  const d = res.data;
  approxEqual(d.dcDailyWh, 312, 0.01, 'DC daily Wh');
  approxEqual(d.rawAcDailyWh, 1020, 0.01, 'raw AC daily Wh');
  approxEqual(d.rawTotalDailyWh, 1332, 0.01, 'raw total daily Wh');
  approxEqual(d.adjustedAcDailyWh, 1020 / 0.9, 0.05, 'adjusted AC daily Wh');
  approxEqual(d.inverterLossDailyWh, 1020 / 0.9 - 1020, 0.05, 'inverter loss Wh');
  approxEqual(d.totalDailyWh, 1445.333, 0.05, 'total daily Wh');

  approxEqual(d.usableEnergyNeededWh, 2890.667, 0.1, 'usable energy needed');
  approxEqual(d.batteryBankKwh, 3.613, 0.01, 'battery bank kWh');
  approxEqual(d.batteryBankAh, 150.56, 0.1, 'battery bank Ah @ 24V');

  approxEqual(d.batteryChargeInputWh, 1521.403, 0.1, 'required solar harvest');
  approxEqual(d.effectiveSunHours, 3.6, 0.001, 'effective sun hours');
  approxEqual(d.rawArrayWatts, 422.612, 0.1, 'raw array W');
  assert.equal(d.panelCount, 2);
  assert.equal(d.recommendedArrayWatts, 800);

  approxEqual(d.mpptMinAmps, (800 / 24) * MPPT_SAFETY_FACTOR, 0.05, 'MPPT min amps');
  assert.equal(d.mpptRecommendedAmps, 50);

  assert.equal(d.acRunningWatts, 1135);
  approxEqual(d.inverterRequiredContinuousWatts, 1418.75, 0.05, 'inverter required continuous');
  assert.equal(d.peakSurgeWatts, 1275);
  assert.equal(d.inverterNeeded, true);
  assert.equal(d.inverterRecommendedWatts, 1500);
  assert.equal(d.inverterSurgeRatingWatts, 3000);
  assert.equal(d.inverterSurgeOk, true);
  assert.equal(d.voltageRecommendation, 12);
  assert.equal(d.voltageBelowRecommended, false);
});

test('all 4 scenario presets compute cleanly with valid sizing invariants', () => {
  const presets: readonly PresetId[] = PRESET_IDS;
  assert.equal(presets.length, 4);

  for (const preset of presets) {
    const input: SolarInput = getPresetInput(preset);
    const res = calculateSolarSystem(input);
    if (!res.ok) assert.fail(`${preset}: ${res.error}`);

    const d = res.data;
    assert.ok(d.totalDailyWh > 0, `${preset}: totalDailyWh > 0`);
    assert.ok(d.panelCount >= 1, `${preset}: panelCount >= 1`);
    assert.equal(d.recommendedArrayWatts, d.panelCount * input.panelUnitWatts);
    assert.ok(d.solarCoverageRatio >= 1.0, `${preset}: array meets or exceeds daily demand`);
    assert.ok(d.mpptRecommendedAmps >= d.mpptMinAmps, `${preset}: MPPT covers 1.25x`);
    assert.equal(d.inverterSurgeOk, true, `${preset}: surge rating ok`);
  }
});

test('inverter efficiency loss applies ONLY to AC loads and never to DC loads', () => {
  const dcOnly: SolarInput = {
    appliances: [
      {
        id: 'led',
        name: 'DC LED',
        enabled: true,
        qty: 2,
        runningWatts: 25,
        surgeFactor: 2,
        hoursPerDay: 4,
        loadType: 'dc',
      },
    ],
    peakSunHours: 4,
    systemVoltage: 12,
    chemistry: 'lifepo4',
    daysOfAutonomy: 1,
    panelUnitWatts: 200,
    panelDerating: 0.8,
    inverterEfficiency: 0.75,
    safetyMargin: 0.25,
  };

  const res = calculateSolarSystem(dcOnly);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.rawAcDailyWh, 0);
  assert.equal(res.data.inverterLossDailyWh, 0);
  assert.equal(res.data.dcDailyWh, 200);
  assert.equal(res.data.totalDailyWh, 200);
  assert.equal(res.data.inverterNeeded, false);
  assert.equal(res.data.inverterRecommendedWatts, 0);
  assert.equal(res.data.peakSurgeWatts, 0);

  const acSame: SolarInput = {
    ...dcOnly,
    appliances: [{ ...dcOnly.appliances[0], loadType: 'ac' }],
  };
  const acRes = calculateSolarSystem(acSame);
  if (!acRes.ok) assert.fail(acRes.error);

  approxEqual(acRes.data.adjustedAcDailyWh, 200 / 0.75, 0.01, 'AC adjusted Wh');
  approxEqual(acRes.data.inverterLossDailyWh, 200 / 0.75 - 200, 0.01, 'AC inverter loss');
  assert.equal(acRes.data.inverterNeeded, true);
});

test('chemistry comparison: AGM and Gel require larger banks and more solar than LiFePO4', () => {
  const base: SolarInput = getPresetInput('weekend-cabin');
  const liRes = calculateSolarSystem({ ...base, chemistry: 'lifepo4' });
  const agmRes = calculateSolarSystem({ ...base, chemistry: 'agm' });
  const gelRes = calculateSolarSystem({ ...base, chemistry: 'gel' });

  if (!liRes.ok) assert.fail(liRes.error);
  if (!agmRes.ok) assert.fail(agmRes.error);
  if (!gelRes.ok) assert.fail(gelRes.error);

  assert.equal(CHEMISTRY_SPECS.lifepo4.maxDod, 0.8);
  assert.equal(CHEMISTRY_SPECS.agm.maxDod, 0.5);
  assert.equal(CHEMISTRY_SPECS.gel.maxDod, 0.5);

  assert.ok(agmRes.data.batteryBankKwh > liRes.data.batteryBankKwh);
  assert.ok(gelRes.data.batteryBankKwh > liRes.data.batteryBankKwh);
  assert.ok(agmRes.data.batteryChargeInputWh > gelRes.data.batteryChargeInputWh);
  assert.ok(gelRes.data.batteryChargeInputWh > liRes.data.batteryChargeInputWh);
});

test('peak surge sizing picks largest single motor delta and scales inverter if needed', () => {
  const highSurge: SolarInput = {
    appliances: [
      {
        id: 'pump',
        name: 'Well pump',
        enabled: true,
        qty: 1,
        runningWatts: 800,
        surgeFactor: 5,
        hoursPerDay: 0.5,
        loadType: 'ac',
      },
      {
        id: 'fridge',
        name: 'Fridge',
        enabled: true,
        qty: 1,
        runningWatts: 100,
        surgeFactor: 3,
        hoursPerDay: 8,
        loadType: 'ac',
      },
    ],
    peakSunHours: 4.5,
    systemVoltage: 24,
    chemistry: 'lifepo4',
    daysOfAutonomy: 1,
    panelUnitWatts: 400,
    panelDerating: 0.8,
    inverterEfficiency: 0.9,
    safetyMargin: 0.25,
  };

  const res = calculateSolarSystem(highSurge);
  if (!res.ok) assert.fail(res.error);

  // Running: 900W. Pump surge delta: (5-1)*800 = 3200W. Fridge delta: 200W.
  // Peak surge: 900 + 3200 = 4100W. Half surge = 2050W > 900*1.25 = 1125W.
  assert.equal(res.data.maxSingleSurgeDeltaWatts, 3200);
  assert.equal(res.data.peakSurgeWatts, 4100);
  assert.equal(res.data.inverterMinContinuousWatts, 2050);
  assert.equal(res.data.inverterRecommendedWatts, 2500);
  assert.equal(res.data.inverterSurgeRatingWatts, 5000);
  assert.equal(res.data.inverterSurgeOk, true);
});

test('system voltage recommendation flags under-volted large arrays', () => {
  assert.equal(recommendSystemVoltage(800, 1500, 3600), 12);
  assert.equal(recommendSystemVoltage(2400, 2000, 6000), 24);
  assert.equal(recommendSystemVoltage(1600, 3000, 11800), 48);
  assert.equal(recommendSystemVoltage(4200, 3000, 5000), 48);
  assert.equal(recommendSystemVoltage(2000, 5000, 5000), 48);

  const homeAt12V: SolarInput = {
    ...getPresetInput('home-backup'),
    systemVoltage: 12,
  };
  const res = calculateSolarSystem(homeAt12V);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.voltageRecommendation, 48);
  assert.equal(res.data.voltageBelowRecommended, true);
});

test('disabled appliances are excluded from totals while remaining in breakdown items', () => {
  const base: SolarInput = getPresetInput('weekend-cabin');
  const withKettleDisabled: SolarInput = {
    ...base,
    appliances: base.appliances.map((item) =>
      item.id === 'cabin-kettle' ? { ...item, enabled: false } : item,
    ),
  };

  const res = calculateSolarSystem(withKettleDisabled);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.items.length, base.appliances.length);
  assert.equal(res.data.enabledCount, base.appliances.length - 1);
  assert.equal(res.data.acRunningWatts, 135);
  assert.equal(res.data.rawAcDailyWh, 820);
});

test('pickStandardSize handles exact matches, intermediate values, and overflow above table', () => {
  assert.equal(pickStandardSize(0, STANDARD_MPPT_AMPS, 10), 0);
  assert.equal(pickStandardSize(50, STANDARD_MPPT_AMPS, 10), 50);
  assert.equal(pickStandardSize(41.7, STANDARD_MPPT_AMPS, 10), 50);
  assert.equal(pickStandardSize(315, STANDARD_MPPT_AMPS, 10), 320);
  assert.equal(pickStandardSize(1501, STANDARD_INVERTER_WATTS, 1000), 2000);
  assert.equal(pickStandardSize(16200, STANDARD_INVERTER_WATTS, 1000), 17000);
});

test('SVG diagram layout builds 5 nodes and toggles DC bypass bus accurately', () => {
  const cabinRes = calculateSolarSystem(getPresetInput('weekend-cabin'));
  if (!cabinRes.ok) assert.fail(cabinRes.error);
  const cabinLayout = buildDiagramLayout(cabinRes.data);
  assert.equal(cabinLayout.nodes.length, 5);
  assert.equal(cabinLayout.edges.length, 4);
  assert.equal(cabinLayout.hasDcBypass, true);
  assert.ok(cabinLayout.dcBypassPath.startsWith('M '));

  const homeRes = calculateSolarSystem(getPresetInput('home-backup'));
  if (!homeRes.ok) assert.fail(homeRes.error);
  const homeLayout = buildDiagramLayout(homeRes.data);
  assert.equal(homeLayout.hasDcBypass, false);
});

test('CSV export includes UTF-8 BOM, escapes commas/quotes, and appends summary metrics', () => {
  const input: SolarInput = {
    ...getPresetInput('weekend-cabin'),
    appliances: [
      {
        id: 'comma-app',
        name: 'Fridge, "Mini" AC',
        enabled: true,
        qty: 1,
        runningWatts: 100,
        surgeFactor: 2,
        hoursPerDay: 5,
        loadType: 'ac',
      },
    ],
  };
  const res = calculateSolarSystem(input);
  if (!res.ok) assert.fail(res.error);

  const csv = buildSolarCsv(res.data, SAMPLE_CSV_LABELS);
  assert.ok(csv.startsWith('\uFEFF'), 'starts with UTF-8 BOM');
  assert.ok(csv.includes('"Fridge, ""Mini"" AC"'), 'escapes commas and double quotes');
  assert.ok(csv.includes('Summary,Metric,Value'));
  assert.ok(csv.includes('Wh/day'));
});

test('validation rejects empty, disabled, out-of-range, and malformed inputs', () => {
  const base: SolarInput = getPresetInput('weekend-cabin');

  const noApps = calculateSolarSystem({ ...base, appliances: [] });
  assert.equal(noApps.ok, false);
  if (!noApps.ok) assert.equal(noApps.error, 'noAppliances');

  const allDisabled = calculateSolarSystem({
    ...base,
    appliances: base.appliances.map((a) => ({ ...a, enabled: false })),
  });
  assert.equal(allDisabled.ok, false);
  if (!allDisabled.ok) assert.equal(allDisabled.error, 'noEnabledLoads');

  const tooMany: Appliance[] = Array.from({ length: BOUNDS.maxAppliances + 1 }, (_, i) => ({
    id: `app-${i}`,
    name: `Item ${i}`,
    enabled: true,
    qty: 1,
    runningWatts: 10,
    surgeFactor: 1,
    hoursPerDay: 1,
    loadType: 'dc',
  }));
  const tooManyRes = calculateSolarSystem({ ...base, appliances: tooMany });
  assert.equal(tooManyRes.ok, false);
  if (!tooManyRes.ok) assert.equal(tooManyRes.error, 'tooManyAppliances');

  const badSun = calculateSolarSystem({ ...base, peakSunHours: 1.0 });
  assert.equal(badSun.ok, false);
  if (!badSun.ok) assert.equal(badSun.error, 'invalidSunHours');

  const badAutonomy = calculateSolarSystem({ ...base, daysOfAutonomy: 2.5 });
  assert.equal(badAutonomy.ok, false);
  if (!badAutonomy.ok) assert.equal(badAutonomy.error, 'invalidAutonomy');

  const badPanel = calculateSolarSystem({ ...base, panelUnitWatts: 750 });
  assert.equal(badPanel.ok, false);
  if (!badPanel.ok) assert.equal(badPanel.error, 'invalidPanelWatts');

  const badDerating = calculateSolarSystem({ ...base, panelDerating: 0.3 });
  assert.equal(badDerating.ok, false);
  if (!badDerating.ok) assert.equal(badDerating.error, 'invalidDerating');

  const badInvEff = calculateSolarSystem({ ...base, inverterEfficiency: 0.99 });
  assert.equal(badInvEff.ok, false);
  if (!badInvEff.ok) assert.equal(badInvEff.error, 'invalidInverterEff');

  const badMargin = calculateSolarSystem({ ...base, safetyMargin: 1.5 });
  assert.equal(badMargin.ok, false);
  if (!badMargin.ok) assert.equal(badMargin.error, 'invalidSafetyMargin');

  const badAppliance = calculateSolarSystem({
    ...base,
    appliances: [{ ...base.appliances[0], hoursPerDay: 25 }],
  });
  assert.equal(badAppliance.ok, false);
  if (!badAppliance.ok) assert.equal(badAppliance.error, 'invalidAppliance');

  const badVoltage = calculateSolarSystem({
    ...base,
    systemVoltage: 36 as unknown as 12,
  });
  assert.equal(badVoltage.ok, false);
  if (!badVoltage.ok) assert.equal(badVoltage.error, 'invalidVoltage');
});
