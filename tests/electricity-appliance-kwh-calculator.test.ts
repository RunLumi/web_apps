import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APPLIANCE_LIBRARY,
  buildCsvReport,
  buildPresetAppliances,
  calculateLoadSummary,
  calculateUpgradePayback,
  computeDailyEnergy,
  computeEffectiveRate,
  DEFAULT_TARIFF,
  HOME_PRESETS,
  MAX_APPLIANCES,
  RATE_PRESETS,
  sanitizeCsvCell,
  type ApplianceItem,
  type TariffConfig,
} from '../src/apps/electricity-appliance-kwh-calculator/electricity.ts';

function approxEqual(actual: number, expected: number, eps = 1e-6) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

test('worked example: space heater + 55" LED TV at $0.17/kWh and 385 g CO2e/kWh', () => {
  const appliances: ApplianceItem[] = [
    {
      id: 'heater',
      name: 'Space Heater',
      activeWatts: 1500,
      dutyCyclePct: 100,
      standbyWatts: 0,
      hoursPerDay: 4,
      daysPerWeek: 7,
      quantity: 1,
    },
    {
      id: 'tv',
      name: '55" LED TV',
      activeWatts: 110,
      dutyCyclePct: 100,
      standbyWatts: 4,
      hoursPerDay: 4,
      daysPerWeek: 7,
      quantity: 1,
    },
  ];
  const tariff: TariffConfig = {
    ...DEFAULT_TARIFF,
    currency: 'USD',
    flatRate: 0.17,
    touEnabled: false,
    carbonIntensityGPerKwh: 385,
  };

  const summary = calculateLoadSummary(appliances, tariff);
  assert.ok(summary);

  const heater = summary.items.find((i) => i.id === 'heater');
  const tv = summary.items.find((i) => i.id === 'tv');
  assert.ok(heater && tv);

  // Sorted highest kWh first
  assert.equal(summary.items[0].id, 'heater');

  approxEqual(heater.totalDailyKwh, 6.0);
  approxEqual(heater.monthlyKwh, 182.5);
  approxEqual(heater.annualKwh, 2190.0);
  approxEqual(heater.annualCost, 372.3);

  approxEqual(tv.activeDailyKwh, 0.44);
  approxEqual(tv.standbyHoursPerDay, 20);
  approxEqual(tv.standbyDailyKwh, 0.08);
  approxEqual(tv.totalDailyKwh, 0.52);
  approxEqual(tv.standbySharePct, (0.08 / 0.52) * 100);
  approxEqual(tv.annualKwh, 189.8);
  approxEqual(tv.annualCost, 32.266);

  approxEqual(summary.totalDailyKwh, 6.52);
  approxEqual(summary.totalMonthlyKwh, (6.52 * 365) / 12);
  approxEqual(summary.totalMonthlyCost, ((6.52 * 365) / 12) * 0.17);
  approxEqual(summary.totalAnnualKwh, 2379.8);
  approxEqual(summary.totalAnnualCost, 404.566);
  approxEqual(summary.annualCo2Kg, 916.223);
});

test('worked example: LED upgrade payback replacing four 60 W bulbs with 9 W LEDs', () => {
  const result = calculateUpgradePayback({
    oldWatts: 60,
    oldDutyCyclePct: 100,
    oldStandbyWatts: 0,
    newWatts: 9,
    newDutyCyclePct: 100,
    newStandbyWatts: 0,
    hoursPerDay: 5,
    daysPerWeek: 7,
    quantity: 4,
    purchasePrice: 24,
    ratePerKwh: 0.17,
    carbonIntensityGPerKwh: 385,
  });
  assert.ok(result);
  assert.equal(result.status, 'saves');
  approxEqual(result.oldAnnualKwh, 438.0);
  approxEqual(result.newAnnualKwh, 65.7);
  approxEqual(result.savedAnnualKwh, 372.3);
  approxEqual(result.savedAnnualCost, 63.291);
  approxEqual(result.savedMonthlyCost, 63.291 / 12);
  assert.ok(result.paybackMonths !== null);
  approxEqual(result.paybackMonths, 24 / (63.291 / 12), 1e-4);
  approxEqual(result.tenYearNetSavings, 632.91 - 24, 1e-4);
});

test('duty cycle & standby avoid double counting on 24/7 appliances', () => {
  const fridge = computeDailyEnergy(180, 35, 0, 24, 7, 1);
  approxEqual(fridge.activeDailyKwh, (180 * 0.35 * 24) / 1000);
  approxEqual(fridge.standbyHoursPerDay, 0);
  approxEqual(fridge.standbyDailyKwh, 0);
  approxEqual(fridge.totalDailyKwh, 1.512);

  // Router running 24/7 with standby field set should not double-count standby
  const router = computeDailyEnergy(12, 100, 5, 24, 7, 1);
  approxEqual(router.standbyHoursPerDay, 0);
  approxEqual(router.standbyDailyKwh, 0);
  approxEqual(router.totalDailyKwh, 0.288);

  // Console used 2h/day 5d/week => avg 10/7 h active, remainder standby
  const consoleEnergy = computeDailyEnergy(180, 100, 12, 2, 5, 1);
  const activeHrs = 10 / 7;
  const idleHrs = 24 - activeHrs;
  approxEqual(consoleEnergy.avgActiveClockHoursPerDay, activeHrs);
  approxEqual(consoleEnergy.standbyHoursPerDay, idleHrs);
  approxEqual(consoleEnergy.activeDailyKwh, (180 * activeHrs) / 1000);
  approxEqual(consoleEnergy.standbyDailyKwh, (12 * idleHrs) / 1000);
});

test('TOU blended effective rate and flat vs. TOU comparison', () => {
  const touTariff: TariffConfig = {
    currency: 'USD',
    flatRate: 0.2,
    touEnabled: true,
    peakRate: 0.4,
    offPeakRate: 0.1,
    peakSharePct: 25,
    carbonIntensityGPerKwh: 300,
  };
  approxEqual(computeEffectiveRate(touTariff), 0.175);

  const summary = calculateLoadSummary(
    [
      {
        id: 'load',
        name: 'EV Charger',
        activeWatts: 1000,
        dutyCyclePct: 100,
        standbyWatts: 0,
        hoursPerDay: 10,
        daysPerWeek: 7,
        quantity: 1,
      },
    ],
    touTariff,
  );
  assert.ok(summary);
  approxEqual(summary.totalAnnualKwh, 3650);
  approxEqual(summary.flatAnnualCost, 730);
  approxEqual(summary.touPeakAnnualCost, 3650 * 0.25 * 0.4);
  approxEqual(summary.touOffPeakAnnualCost, 3650 * 0.75 * 0.1);
  approxEqual(summary.totalAnnualCost, 3650 * 0.175);
  approxEqual(summary.touVsFlatAnnualDiff, -91.25);
});

test('library has 27 unique appliances, 5 rate presets, and 3 valid home presets', () => {
  assert.equal(APPLIANCE_LIBRARY.length, 27);
  const ids = new Set(APPLIANCE_LIBRARY.map((i) => i.id));
  assert.equal(ids.size, 27);
  assert.equal(RATE_PRESETS.length, 5);
  assert.equal(HOME_PRESETS.length, 3);

  for (const preset of HOME_PRESETS) {
    const items = buildPresetAppliances(preset.id, (id) => `name:${id}`);
    assert.ok(items.length >= 6);
    assert.ok(items.length <= MAX_APPLIANCES);
    const summary = calculateLoadSummary(items, DEFAULT_TARIFF);
    assert.ok(summary);
    assert.ok(summary.totalAnnualKwh > 0);
  }
});

test('upgrade payback edge cases: zero price, equal wattage, higher wattage', () => {
  const zeroCost = calculateUpgradePayback({
    oldWatts: 100,
    oldDutyCyclePct: 100,
    oldStandbyWatts: 0,
    newWatts: 50,
    newDutyCyclePct: 100,
    newStandbyWatts: 0,
    hoursPerDay: 4,
    daysPerWeek: 7,
    quantity: 1,
    purchasePrice: 0,
    ratePerKwh: 0.2,
    carbonIntensityGPerKwh: 300,
  });
  assert.ok(zeroCost);
  assert.equal(zeroCost.paybackMonths, 0);
  assert.equal(zeroCost.status, 'saves');

  const same = calculateUpgradePayback({
    oldWatts: 100,
    oldDutyCyclePct: 100,
    oldStandbyWatts: 0,
    newWatts: 100,
    newDutyCyclePct: 100,
    newStandbyWatts: 0,
    hoursPerDay: 4,
    daysPerWeek: 7,
    quantity: 1,
    purchasePrice: 50,
    ratePerKwh: 0.2,
    carbonIntensityGPerKwh: 300,
  });
  assert.ok(same);
  assert.equal(same.status, 'same');
  assert.equal(same.paybackMonths, null);

  const worse = calculateUpgradePayback({
    oldWatts: 50,
    oldDutyCyclePct: 100,
    oldStandbyWatts: 0,
    newWatts: 100,
    newDutyCyclePct: 100,
    newStandbyWatts: 0,
    hoursPerDay: 4,
    daysPerWeek: 7,
    quantity: 1,
    purchasePrice: 50,
    ratePerKwh: 0.2,
    carbonIntensityGPerKwh: 300,
  });
  assert.ok(worse);
  assert.equal(worse.status, 'costs-more');
  assert.equal(worse.paybackMonths, null);
  assert.ok(worse.savedAnnualCost < 0);
});

test('bounds and invalid inputs return null cleanly', () => {
  const validItem: ApplianceItem = {
    id: 'ok',
    name: 'Lamp',
    activeWatts: 10,
    dutyCyclePct: 100,
    standbyWatts: 0,
    hoursPerDay: 5,
    daysPerWeek: 7,
    quantity: 1,
  };

  assert.equal(calculateLoadSummary([{ ...validItem, activeWatts: -1 }], DEFAULT_TARIFF), null);
  assert.equal(calculateLoadSummary([{ ...validItem, dutyCyclePct: 101 }], DEFAULT_TARIFF), null);
  assert.equal(calculateLoadSummary([{ ...validItem, hoursPerDay: 25 }], DEFAULT_TARIFF), null);
  assert.equal(calculateLoadSummary([{ ...validItem, daysPerWeek: 8 }], DEFAULT_TARIFF), null);
  assert.equal(calculateLoadSummary([{ ...validItem, quantity: 1.5 }], DEFAULT_TARIFF), null);
  assert.equal(calculateLoadSummary([{ ...validItem, standbyWatts: Number.NaN }], DEFAULT_TARIFF), null);
  assert.equal(
    calculateLoadSummary(
      [validItem],
      { ...DEFAULT_TARIFF, carbonIntensityGPerKwh: 5000 },
    ),
    null,
  );
  assert.equal(
    calculateLoadSummary(
      [validItem],
      { ...DEFAULT_TARIFF, touEnabled: true, peakSharePct: 120 },
    ),
    null,
  );

  // Exceeding MAX_APPLIANCES
  const tooMany = Array.from({ length: MAX_APPLIANCES + 1 }, (_, i) => ({
    ...validItem,
    id: `item-${i}`,
  }));
  assert.equal(calculateLoadSummary(tooMany, DEFAULT_TARIFF), null);

  // Empty list is valid and returns zero totals
  const empty = calculateLoadSummary([], DEFAULT_TARIFF);
  assert.ok(empty);
  assert.equal(empty.totalAnnualKwh, 0);
  assert.equal(empty.totalAnnualCost, 0);
});

test('CSV export neutralizes formula injection and escapes quotes/commas', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitizeCsvCell('+cmd'), "'+cmd");
  assert.equal(sanitizeCsvCell('-5'), "'-5");
  assert.equal(sanitizeCsvCell('@alert'), "'@alert");
  assert.equal(sanitizeCsvCell('AC, "Living"'), '"AC, ""Living"""');

  const summary = calculateLoadSummary(
    [
      {
        id: 'evil',
        name: '=HYPERLINK("http://x")',
        activeWatts: 100,
        dutyCyclePct: 100,
        standbyWatts: 0,
        hoursPerDay: 1,
        daysPerWeek: 7,
        quantity: 1,
      },
    ],
    DEFAULT_TARIFF,
  );
  assert.ok(summary);
  const csv = buildCsvReport(summary, 'USD', {
    appliance: 'Appliance',
    qty: 'Qty',
    activeW: 'Active W',
    dutyPct: 'Duty %',
    standbyW: 'Standby W',
    hoursDay: 'Hours/Day',
    daysWeek: 'Days/Week',
    dailyKwh: 'Daily kWh',
    monthlyKwh: 'Monthly kWh',
    annualKwh: 'Annual kWh',
    monthlyCost: 'Monthly Cost',
    annualCost: 'Annual Cost',
    annualCo2Kg: 'CO2e kg',
    sharePct: 'Share %',
    totalRow: 'TOTAL',
  });
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[1].startsWith('"\'=HYPERLINK(""http://x"")"'));
  assert.ok(lines[2].startsWith('TOTAL,'));
});
