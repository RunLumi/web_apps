import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  buildDripCsv,
  calculateDrip,
  convertDripInputUnits,
  errorLimit,
  runsPastOneDay,
  DEFAULT_DRIP_INPUT,
  formatDurationHhMm,
  GAL_PER_SQFT_INCH,
  getPresetInput,
  LITERS_PER_GALLON,
  MAX_GROUPS,
  PRESET_IDS,
  WEEKS_PER_MONTH,
} from '../src/apps/drip-irrigation-calculator/drip.ts';

function approx(actual: number, expected: number, eps = 1e-6, message?: string) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${message ? message + ': ' : ''}expected ${actual} to be within ${eps} of ${expected}`,
  );
}

test('default worked example (Vegetable Bed: 20 × 1.0 GPH, 0.5 gal/emitter)', () => {
  const res = calculateDrip(DEFAULT_DRIP_INPUT);
  if (!res.ok) assert.fail(res.error);

  const v = res.value;
  assert.equal(v.totalEmitters, 20);
  approx(v.totalFlowGph, 20);
  approx(v.totalFlowGpm, 20 / 60);
  approx(v.totalFlowLh, 20 * LITERS_PER_GALLON);
  approx(v.totalFlowLmin, (20 * LITERS_PER_GALLON) / 60);
  approx(v.totalVolumeGal, 10);
  approx(v.totalVolumeL, 10 * LITERS_PER_GALLON);
  approx(v.avgPerEmitterGal, 0.5);
  approx(v.runtimeMinutes, 30);
  approx(v.runtimeHours, 0.5);
  assert.equal(v.runtimeFormatted, '00:30');
  assert.ok(v.equivalentDepthIn !== null && v.equivalentDepthMm !== null);
  approx(v.equivalentDepthIn, 10 / (50 * GAL_PER_SQFT_INCH), 1e-6);
  approx(v.equivalentDepthMm, 8.1491666667, 1e-4);
  approx(v.capacityUtilizationPct, (20 / 240) * 100);
  assert.equal(v.nearCapacity, false);
  assert.equal(v.exceedsCapacity, false);
  assert.equal(v.recommendedZones, 1);
  approx(v.weeklyGal, 30);
  approx(v.weeklyL, 30 * LITERS_PER_GALLON);
  approx(v.monthlyGal, 30 * WEEKS_PER_MONTH);
  approx(v.monthlyL, 30 * WEEKS_PER_MONTH * LITERS_PER_GALLON);
  assert.equal(v.monthlyL.toFixed(2), '486.70');
});

test('multi-emitter-group zone computes exact group flow shares and per-emitter delivery', () => {
  const res = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    groups: [
      { id: 'a', label: 'Tomatoes', count: 20, flowRate: 1.0 },
      { id: 'b', label: 'Squash', count: 10, flowRate: 2.0 },
    ],
    targetBasis: 'total-zone',
    targetAmount: 20,
    area: 0,
  });
  if (!res.ok) assert.fail(res.error);

  const v = res.value;
  assert.equal(v.totalEmitters, 30);
  approx(v.totalFlowGph, 40);
  approx(v.runtimeMinutes, 30);
  assert.equal(v.equivalentDepthIn, null);
  assert.equal(v.equivalentDepthMm, null);
  assert.equal(v.groups.length, 2);
  approx(v.groups[0].groupFlowGph, 20);
  approx(v.groups[0].sharePct, 50);
  approx(v.groups[0].perEmitterGal, 0.5);
  approx(v.groups[0].groupVolumeGal, 10);
  approx(v.groups[1].groupFlowGph, 20);
  approx(v.groups[1].sharePct, 50);
  approx(v.groups[1].perEmitterGal, 1.0);
  approx(v.groups[1].groupVolumeGal, 10);
});

test('fixed-runtime mode (Hedge Drip Line preset)', () => {
  const res = calculateDrip(getPresetInput('hedge-line', 'imperial'));
  if (!res.ok) assert.fail(res.error);

  const v = res.value;
  assert.equal(v.totalEmitters, 40);
  approx(v.totalFlowGph, 40);
  approx(v.runtimeMinutes, 45);
  assert.equal(v.runtimeFormatted, '00:45');
  approx(v.totalVolumeGal, 30);
  approx(v.avgPerEmitterGal, 0.75);
  assert.ok(v.equivalentDepthIn !== null);
  approx(v.equivalentDepthIn, 30 / (120 * GAL_PER_SQFT_INCH), 1e-6);
  approx(v.weeklyGal, 90);
});

test('target depth mode in imperial units', () => {
  const res = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    targetBasis: 'depth',
    targetDepth: 0.5,
    area: 50,
  });
  if (!res.ok) assert.fail(res.error);

  const expectedGal = 0.5 * 50 * GAL_PER_SQFT_INCH;
  approx(res.value.totalVolumeGal, expectedGal, 1e-6);
  approx(res.value.runtimeMinutes, (expectedGal / 20) * 60, 1e-6);
  assert.ok(res.value.equivalentDepthIn !== null);
  approx(res.value.equivalentDepthIn, 0.5, 1e-6);
});

test('metric L/h and mm depth identity (1 mm over 1 m² = 1 L)', () => {
  const res = calculateDrip({
    units: 'metric',
    mode: 'target-volume',
    targetBasis: 'depth',
    groups: [{ id: 'm1', label: 'Raised bed', count: 25, flowRate: 4 }],
    targetAmount: 2,
    targetDepth: 10,
    area: 10,
    runtimeMinutes: 60,
    sessionsPerWeek: 2,
    maxFlowLimit: 900,
  });
  if (!res.ok) assert.fail(res.error);

  const v = res.value;
  approx(v.totalFlowLh, 100);
  approx(v.totalFlowLmin, 100 / 60);
  approx(v.totalVolumeL, 100);
  approx(v.runtimeMinutes, 60);
  assert.equal(v.runtimeFormatted, '01:00');
  assert.ok(v.equivalentDepthMm !== null);
  approx(v.equivalentDepthMm, 10);
  approx(v.weeklyL, 200);
});

test('pipe/valve capacity check detects near-limit and overflow states', () => {
  const near = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    groups: [{ id: 'g1', label: '', count: 200, flowRate: 1 }],
    maxFlowLimit: 240,
  });
  if (!near.ok) assert.fail(near.error);
  assert.equal(near.value.nearCapacity, true);
  assert.equal(near.value.exceedsCapacity, false);
  assert.equal(near.value.recommendedZones, 1);

  const over = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    groups: [{ id: 'g1', label: '', count: 300, flowRate: 1 }],
    maxFlowLimit: 240,
  });
  if (!over.ok) assert.fail(over.error);
  assert.equal(over.value.exceedsCapacity, true);
  assert.equal(over.value.nearCapacity, false);
  approx(over.value.capacityUtilizationPct, 125);
  assert.equal(over.value.recommendedZones, 2);

  // Exact limit should not warn as exceeded
  const exact = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    groups: [{ id: 'g1', label: '', count: 240, flowRate: 1 }],
    maxFlowLimit: 240,
  });
  if (!exact.ok) assert.fail(exact.error);
  assert.equal(exact.value.exceedsCapacity, false);
  assert.equal(exact.value.nearCapacity, true);
  assert.equal(exact.value.recommendedZones, 1);
});

test('all presets validate cleanly in both imperial and metric', () => {
  for (const presetId of PRESET_IDS) {
    const imp = calculateDrip(getPresetInput(presetId, 'imperial'));
    if (!imp.ok) assert.fail(`${presetId} imperial failed: ${imp.error}`);
    const met = calculateDrip(getPresetInput(presetId, 'metric'));
    if (!met.ok) assert.fail(`${presetId} metric failed: ${met.error}`);
  }
});

test('unit conversion preserves physical runtime closely across round-trip', () => {
  const metric = convertDripInputUnits(DEFAULT_DRIP_INPUT, 'metric');
  const back = convertDripInputUnits(metric, 'imperial');
  const origRes = calculateDrip(DEFAULT_DRIP_INPUT);
  const metricRes = calculateDrip(metric);
  const backRes = calculateDrip(back);
  if (!origRes.ok) assert.fail(origRes.error);
  if (!metricRes.ok) assert.fail(metricRes.error);
  if (!backRes.ok) assert.fail(backRes.error);

  approx(metricRes.value.runtimeMinutes, origRes.value.runtimeMinutes, 0.2);
  approx(backRes.value.runtimeMinutes, origRes.value.runtimeMinutes, 0.2);
});

test('CSV export includes headers, summary, groups, and escapes special characters', () => {
  const res = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    groups: [{ id: 'g1', label: 'Herbs, "Patio"', count: 20, flowRate: 1 }],
  });
  if (!res.ok) assert.fail(res.error);

  const csv = buildDripCsv(res.value, { csvMetric: 'Metric', csvValue: 'Value' });
  assert.ok(csv.startsWith('Metric,Value\r\n'));
  assert.ok(csv.includes('"Herbs, ""Patio"""'));
  assert.ok(csv.includes('00:30'));
  assert.ok(csv.includes('486.70'));
});

test('formatDurationHhMm handles rounding across hour boundary', () => {
  assert.equal(formatDurationHhMm(30), '00:30');
  assert.equal(formatDurationHhMm(59.995), '01:00');
  assert.equal(formatDurationHhMm(85.714), '01:26');
  assert.equal(formatDurationHhMm(150), '02:30');
});

test('validation rejects invalid inputs with exact error codes', () => {
  const empty = calculateDrip({ ...DEFAULT_DRIP_INPUT, groups: [] });
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'emptyGroups');

  const tooMany = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    groups: Array.from({ length: MAX_GROUPS + 1 }, (_, i) => ({
      id: `g${i}`,
      label: '',
      count: 1,
      flowRate: 1,
    })),
  });
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.error, 'tooManyGroups');

  const badCount = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    groups: [{ id: 'g1', label: '', count: 2.5, flowRate: 1 }],
  });
  assert.equal(badCount.ok, false);
  if (!badCount.ok) assert.equal(badCount.error, 'invalidEmitterCount');

  const zeroRate = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    groups: [{ id: 'g1', label: '', count: 10, flowRate: 0 }],
  });
  assert.equal(zeroRate.ok, false);
  if (!zeroRate.ok) assert.equal(zeroRate.error, 'invalidFlowRate');

  const badTarget = calculateDrip({ ...DEFAULT_DRIP_INPUT, targetAmount: -1 });
  assert.equal(badTarget.ok, false);
  if (!badTarget.ok) assert.equal(badTarget.error, 'invalidTargetAmount');

  const badDepth = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    targetBasis: 'depth',
    targetDepth: 50,
    area: 50,
  });
  assert.equal(badDepth.ok, false);
  if (!badDepth.ok) assert.equal(badDepth.error, 'invalidTargetDepth');

  const missingArea = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    targetBasis: 'depth',
    targetDepth: 0.5,
    area: 0,
  });
  assert.equal(missingArea.ok, false);
  if (!missingArea.ok) assert.equal(missingArea.error, 'invalidArea');

  const badRuntime = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    mode: 'fixed-runtime',
    runtimeMinutes: 2000,
  });
  assert.equal(badRuntime.ok, false);
  if (!badRuntime.ok) assert.equal(badRuntime.error, 'invalidRuntime');

  const badSessions = calculateDrip({ ...DEFAULT_DRIP_INPUT, sessionsPerWeek: 0 });
  assert.equal(badSessions.ok, false);
  if (!badSessions.ok) assert.equal(badSessions.error, 'invalidSessionsPerWeek');

  const badLimit = calculateDrip({ ...DEFAULT_DRIP_INPUT, maxFlowLimit: Number.NaN });
  assert.equal(badLimit.ok, false);
  if (!badLimit.ok) assert.equal(badLimit.error, 'invalidMaxFlowLimit');
});

const defaultResult = () => {
  const res = calculateDrip(DEFAULT_DRIP_INPUT);
  if (!res.ok) assert.fail(res.error);
  return res.value;
};

test('CSV follows the locale delimiter and decimal separator', () => {
  const semicolon = buildDripCsv(defaultResult(), {}, { delimiter: ';', decimal: ',' }).split('\r\n');
  assert.ok(semicolon.includes('Total flow (GPM);0,333'));
  assert.ok(semicolon.includes('Total emitters;20'));
  assert.ok(semicolon.includes('Group 1;20;1,00 / 3,79;20,00 / 75,71;100,0;0,500 / 1,89;10,00 / 37,85'));
  const comma = buildDripCsv(defaultResult(), {}).split('\r\n');
  assert.ok(comma.includes('Total flow (GPM),0.333'));

  const res = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    groups: [{ id: 'a', label: 'Beds; north', count: 2, flowRate: 1 }],
  });
  if (!res.ok) assert.fail(res.error);
  assert.match(buildDripCsv(res.value, {}, { delimiter: ';', decimal: ',' }), /\r\n"Beds; north";2;/);
});

test('CSV group headers keep their units when translated labels are passed', () => {
  const csv = buildDripCsv(defaultResult(), {
    groupColRate: 'Rate',
    groupColFlow: 'Group flow',
    groupColPerEmitter: 'Per emitter',
    groupColVolume: 'Group volume',
    unitGph: 'GPH',
    unitLh: 'L/h',
    unitGal: 'gal',
    unitL: 'L',
  });
  assert.ok(
    csv.includes(
      'Rate (GPH / L/h),Group flow (GPH / L/h),Share (%),Per emitter (gal / L),Group volume (gal / L)',
    ),
  );
});

test('zone count label reads correctly for one zone and for several', () => {
  const en = JSON.parse(
    readFileSync(
      new URL('../src/apps/drip-irrigation-calculator/locales/en.json', import.meta.url),
      'utf8',
    ),
  );
  assert.equal(defaultResult().recommendedZones, 1);
  assert.equal(en.ui.unitZones, 'zone(s)');
});

test('errorLimit names the accepted maximum in the selected units', () => {
  assert.equal(errorLimit('invalidFlowRate', 'imperial'), 1000);
  assert.equal(errorLimit('invalidFlowRate', 'metric'), 4000);
  assert.equal(errorLimit('invalidArea', 'metric'), 100000);
  assert.equal(errorLimit('invalidTargetAmount', 'imperial'), 100000);
  assert.equal(errorLimit('invalidMaxFlowLimit', 'metric'), 40000);
  assert.equal(errorLimit('invalidEmitterCount', 'imperial'), null);

  const at = calculateDrip({ ...DEFAULT_DRIP_INPUT, area: 1000000 });
  const over = calculateDrip({ ...DEFAULT_DRIP_INPUT, area: 1000001 });
  assert.equal(at.ok, true);
  assert.equal(over.ok, false);
});

test('a solved runtime longer than a day is flagged', () => {
  assert.equal(runsPastOneDay(30), false);
  assert.equal(runsPastOneDay(1440), false);
  assert.equal(runsPastOneDay(1440.5), true);
  const long = calculateDrip({
    ...DEFAULT_DRIP_INPUT,
    targetBasis: 'total-zone',
    targetAmount: 100000,
  });
  if (!long.ok) assert.fail(long.error);
  assert.equal(long.value.runtimeFormatted, '5000:00');
  assert.equal(runsPastOneDay(long.value.runtimeMinutes), true);
});

test('every pack keeps the {max} placeholder in the limit messages', () => {
  const dir = new URL('../src/apps/drip-irrigation-calculator/locales/', import.meta.url);
  for (const id of [
    'en',
    'vi',
    'es-419',
    'es-es',
    'de',
    'ja',
    'fr',
    'pt-br',
    'pt-pt',
    'it',
    'nl',
    'ko',
    'zh-hans',
    'zh-hant',
  ]) {
    const { ui } = JSON.parse(readFileSync(new URL(`${id}.json`, dir), 'utf8'));
    for (const key of ['FlowRate', 'TargetAmount', 'Area', 'MaxFlowLimit']) {
      assert.match(ui[`errorInvalid${key}`], /\{max\}/, `${id} ${key}`);
    }
  }
});

test('switching to metric and back keeps the bed area', () => {
  for (const area of [1, 24, 50, 120, 200, 1000000]) {
    const metric = convertDripInputUnits({ ...DEFAULT_DRIP_INPUT, area }, 'metric');
    assert.equal(convertDripInputUnits(metric, 'imperial').area, area);
  }
  assert.equal(convertDripInputUnits(DEFAULT_DRIP_INPUT, 'metric').area, 4.645);
  assert.equal(convertDripInputUnits({ ...DEFAULT_DRIP_INPUT, area: 0 }, 'metric').area, 0);
});

test('switching to imperial and back keeps the bed area', () => {
  for (const area of [1, 5, 10, 20, 50, 100, 12.34, 100000]) {
    const metric = { ...DEFAULT_DRIP_INPUT, units: 'metric' as const, area };
    const imperial = convertDripInputUnits(metric, 'imperial');
    assert.equal(convertDripInputUnits(imperial, 'metric').area, area);
  }
});

test('every pack says the imperial option uses US gallons', () => {
  const usGallon = /US|EE\. UU|EUA|USA|Mỹ|米|미국|美|Amerikaanse/;
  const dir = new URL('../src/apps/drip-irrigation-calculator/locales/', import.meta.url);
  for (const id of [
    'en',
    'vi',
    'es-419',
    'es-es',
    'de',
    'ja',
    'fr',
    'pt-br',
    'pt-pt',
    'it',
    'nl',
    'ko',
    'zh-hans',
    'zh-hant',
  ]) {
    const { ui } = JSON.parse(readFileSync(new URL(`${id}.json`, dir), 'utf8'));
    assert.match(ui.unitsImperial, usGallon, id);
  }
});
