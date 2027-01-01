import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CO2_KG_PER_LITER,
  CO2_KG_PER_US_GALLON,
  DEFAULT_TRIP_INPUT,
  KM_PER_MILE,
  LITERS_PER_IMP_GALLON,
  LITERS_PER_US_GALLON,
  REFERENCE_MPG_US,
  buildLogCsv,
  buildReferenceTable,
  buildTripCsv,
  calculateActualLog,
  calculateTrip,
  convertEconomy,
  currencyDecimals,
  defaultPriceStep,
  formatFixed,
  parseNumericField,
  priceDecimals,
  type LogResult,
  type TripCsvLabels,
} from '../src/apps/fuel-economy-trip-splitter/fuel.ts';

function approxEqual(actual: number, expected: number, epsilon = 1e-6, label?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `${label ? `${label}: ` : ''}expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

const SAMPLE_CSV_LABELS: TripCsvLabels = {
  metric: 'Metric',
  value: 'Value',
  unit: 'Unit',
  distance: 'Distance',
  fuelNeeded: 'Total fuel needed',
  fuelCost: 'Fuel',
  extraCosts: 'Tolls/parking',
  totalCost: 'Total trip cost',
  payers: 'Paying travelers',
  costPerPerson: 'Cost per person',
  driverPays: 'Driver',
  costPerMile: 'Cost/mi',
  costPerKm: 'Cost/km',
  co2: 'Estimated CO2',
  scenarioHeading: 'Sensitivity comparison',
  scenario: 'Scenario',
  economy: 'Economy',
  fuelPrice: 'Fuel price',
  diffVsBaseline: 'vs baseline',
  scenarioNames: {
    eff_minus_20: '-20% efficiency',
    eff_minus_10: '-10% efficiency',
    baseline: 'Baseline',
    eff_plus_10: '+10% efficiency',
    eff_plus_20: '+20% efficiency',
    price_down: 'Price down',
    price_up: 'Price up',
  },
};

test('worked example: 300 mi, 30 MPG (US), $3.60/gal, 4 people matches exact numbers', () => {
  const res = calculateTrip(DEFAULT_TRIP_INPUT);
  if (!res.ok) assert.fail(res.error);

  const r = res.value;
  approxEqual(r.totalDistanceMi, 300, 1e-9, 'totalDistanceMi');
  approxEqual(r.totalDistanceKm, 300 * KM_PER_MILE, 1e-9, 'totalDistanceKm');
  approxEqual(r.fuelUsGal, 10, 1e-9, 'fuelUsGal');
  approxEqual(r.fuelLiters, 10 * LITERS_PER_US_GALLON, 1e-9, 'fuelLiters');
  assert.equal(r.fuelUsGal.toFixed(2), '10.00');
  assert.equal(r.fuelLiters.toFixed(2), '37.85');
  approxEqual(r.fuelCost, 36, 1e-9, 'fuelCost');
  approxEqual(r.extraCosts, 0, 1e-9, 'extraCosts');
  approxEqual(r.totalCost, 36, 1e-9, 'totalCost');
  assert.equal(r.payerCount, 4);
  assert.equal(r.driverExemptApplied, false);
  approxEqual(r.passengerPays, 9, 1e-9, 'passengerPays');
  approxEqual(r.driverPays, 9, 1e-9, 'driverPays');
  approxEqual(r.costPerMile, 0.12, 1e-9, 'costPerMile');
  approxEqual(r.costPerKm, 36 / (300 * KM_PER_MILE), 1e-9, 'costPerKm');
  assert.equal(r.co2Basis, 'us_gal');
  approxEqual(r.co2Kg, 10 * CO2_KG_PER_US_GALLON.gasoline, 1e-9, 'co2Kg');
  assert.equal(r.co2Kg.toFixed(2), '88.87');
});

test('round-trip, extra tolls, and driver-exempt split compute accurately', () => {
  const res = calculateTrip({
    ...DEFAULT_TRIP_INPUT,
    roundTrip: true,
    extraCosts: 18,
    driverExempt: true,
    passengers: 4,
  });
  if (!res.ok) assert.fail(res.error);

  const r = res.value;
  approxEqual(r.totalDistanceMi, 600, 1e-9);
  approxEqual(r.fuelUsGal, 20, 1e-9);
  approxEqual(r.fuelCost, 72, 1e-9);
  approxEqual(r.totalCost, 90, 1e-9);
  assert.equal(r.driverExemptApplied, true);
  assert.equal(r.payerCount, 3);
  approxEqual(r.driverPays, 0, 1e-9);
  approxEqual(r.passengerPays, 30, 1e-9);
});

test('driver-exempt with 1 passenger safely avoids division by zero', () => {
  const res = calculateTrip({
    ...DEFAULT_TRIP_INPUT,
    passengers: 1,
    driverExempt: true,
  });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.driverExemptApplied, false);
  assert.equal(res.value.payerCount, 1);
  approxEqual(res.value.driverPays, 36, 1e-9);
  approxEqual(res.value.passengerPays, 36, 1e-9);
});

test('metric diesel trip in VND uses liter CO2 factor and 0 currency decimals', () => {
  const res = calculateTrip({
    distance: 200,
    distanceUnit: 'km',
    economy: 7.5,
    economyUnit: 'l_per_100km',
    fuelPrice: 20000,
    fuelPriceUnit: 'L',
    currency: '₫',
    roundTrip: false,
    extraCosts: 50000,
    passengers: 2,
    driverExempt: false,
    fuelType: 'diesel',
  });
  if (!res.ok) assert.fail(res.error);

  const r = res.value;
  approxEqual(r.fuelLiters, 15, 1e-9, 'fuelLiters');
  approxEqual(r.fuelCost, 300000, 1e-9, 'fuelCost');
  approxEqual(r.totalCost, 350000, 1e-9, 'totalCost');
  approxEqual(r.passengerPays, 175000, 1e-9, 'passengerPays');
  assert.equal(r.co2Basis, 'liter');
  approxEqual(r.co2Kg, 15 * CO2_KG_PER_LITER.diesel, 1e-9, 'co2Kg');
  assert.equal(currencyDecimals('₫'), 0);
  assert.equal(currencyDecimals('¥'), 0);
  assert.equal(currencyDecimals('$'), 2);
  assert.equal(priceDecimals(3.6, '$'), 2);
  assert.equal(defaultPriceStep('₫'), 5000);
  assert.equal(defaultPriceStep('$'), 0.5);
});

test('fuel economy conversions are exact and mutually invertible across all 4 units', () => {
  const fromUs = convertEconomy(30, 'mpg_us');
  if (!fromUs.ok) assert.fail(fromUs.error);

  approxEqual(fromUs.value.mpgUs, 30, 1e-9);
  approxEqual(
    fromUs.value.mpgUk,
    30 * (LITERS_PER_IMP_GALLON / LITERS_PER_US_GALLON),
    1e-9,
    'mpgUk',
  );
  approxEqual(
    fromUs.value.kmPerL,
    (30 * KM_PER_MILE) / LITERS_PER_US_GALLON,
    1e-9,
    'kmPerL',
  );
  approxEqual(fromUs.value.lPer100km, 100 / fromUs.value.kmPerL, 1e-9, 'lPer100km');

  assert.equal(fromUs.value.mpgUk.toFixed(2), '36.03');
  assert.equal(fromUs.value.lPer100km.toFixed(2), '7.84');
  assert.equal(fromUs.value.kmPerL.toFixed(2), '12.75');

  const fromUk = convertEconomy(fromUs.value.mpgUk, 'mpg_uk');
  if (!fromUk.ok) assert.fail(fromUk.error);
  approxEqual(fromUk.value.mpgUs, 30, 1e-9);

  const fromL100 = convertEconomy(fromUs.value.lPer100km, 'l_per_100km');
  if (!fromL100.ok) assert.fail(fromL100.error);
  approxEqual(fromL100.value.mpgUs, 30, 1e-9);

  const fromKmL = convertEconomy(fromUs.value.kmPerL, 'km_per_l');
  if (!fromKmL.ok) assert.fail(fromKmL.error);
  approxEqual(fromKmL.value.mpgUs, 30, 1e-9);

  const badZero = convertEconomy(0, 'mpg_us');
  assert.equal(badZero.ok, false);
  if (!badZero.ok) assert.equal(badZero.error, 'out_of_range');

  const badNaN = convertEconomy(Number.NaN, 'l_per_100km');
  assert.equal(badNaN.ok, false);
  if (!badNaN.ok) assert.equal(badNaN.error, 'invalid_number');
});

test('reference table contains all preset MPG US rows in ascending order', () => {
  const rows = buildReferenceTable();
  assert.equal(rows.length, REFERENCE_MPG_US.length);
  rows.forEach((row, i) => {
    approxEqual(row.mpgUs, REFERENCE_MPG_US[i], 1e-9);
    assert.ok(row.mpgUk > row.mpgUs);
  });
});

test('sensitivity table covers ±20%/±10% efficiency and clamped price steps', () => {
  const res = calculateTrip(DEFAULT_TRIP_INPUT);
  if (!res.ok) assert.fail(res.error);

  const rows = res.value.sensitivityRows;
  assert.equal(rows.length, 7);

  const minus20 = rows.find((r) => r.id === 'eff_minus_20');
  const baseline = rows.find((r) => r.id === 'baseline');
  const plus20 = rows.find((r) => r.id === 'eff_plus_20');
  const priceDown = rows.find((r) => r.id === 'price_down');
  const priceUp = rows.find((r) => r.id === 'price_up');

  assert.ok(minus20 && baseline && plus20 && priceDown && priceUp);
  approxEqual(minus20.economyAll.mpgUs, 24, 1e-9);
  approxEqual(minus20.totalCost, 45, 1e-9);
  approxEqual(minus20.costDelta, 9, 1e-9);
  approxEqual(baseline.costDelta, 0, 1e-9);
  approxEqual(plus20.economyAll.mpgUs, 36, 1e-9);
  approxEqual(plus20.totalCost, 30, 1e-9);
  approxEqual(plus20.costDelta, -6, 1e-9);
  approxEqual(priceDown.fuelPrice, 3.1, 1e-9);
  approxEqual(priceDown.totalCost, 31, 1e-9);
  approxEqual(priceUp.fuelPrice, 4.1, 1e-9);
  approxEqual(priceUp.totalCost, 41, 1e-9);

  // Price floor clamps at 0 when fuelPrice < priceStep
  const lowPriceRes = calculateTrip({ ...DEFAULT_TRIP_INPUT, fuelPrice: 0.2 });
  if (!lowPriceRes.ok) assert.fail(lowPriceRes.error);
  const clampedDown = lowPriceRes.value.sensitivityRows.find((r) => r.id === 'price_down');
  assert.ok(clampedDown);
  assert.equal(clampedDown.fuelPrice, 0);
});

test('actual trip MPG log supports odometer, direct distance, UK gallons and rejects invalid order', () => {
  const odoRes = calculateActualLog({
    mode: 'odometer',
    odometerStart: 12000,
    odometerEnd: 12300,
    distanceDriven: 0,
    distanceUnit: 'mi',
    fuelUsed: 10,
    fuelUnit: 'gal_us',
    totalPaid: 36,
    currency: '$',
    fuelType: 'gasoline',
  });
  if (!odoRes.ok) assert.fail(odoRes.error);
  approxEqual(odoRes.value.distanceMi, 300, 1e-9);
  approxEqual(odoRes.value.economyAll.mpgUs, 30, 1e-9);
  approxEqual(odoRes.value.costPerMile, 0.12, 1e-9);
  approxEqual(odoRes.value.pricePerUsGal, 3.6, 1e-9);
  approxEqual(odoRes.value.co2Kg, 88.87, 1e-9);

  const distUkRes = calculateActualLog({
    mode: 'distance',
    odometerStart: 0,
    odometerEnd: 0,
    distanceDriven: 400,
    distanceUnit: 'km',
    fuelUsed: 10,
    fuelUnit: 'gal_uk',
    totalPaid: 60,
    currency: '£',
    fuelType: 'diesel',
  });
  if (!distUkRes.ok) assert.fail(distUkRes.error);
  approxEqual(distUkRes.value.fuelLiters, 10 * LITERS_PER_IMP_GALLON, 1e-9);
  assert.equal(distUkRes.value.co2Basis, 'liter');
  approxEqual(
    distUkRes.value.co2Kg,
    10 * LITERS_PER_IMP_GALLON * CO2_KG_PER_LITER.diesel,
    1e-9,
  );

  const badOrder = calculateActualLog({
    mode: 'odometer',
    odometerStart: 12500,
    odometerEnd: 12300,
    distanceDriven: 0,
    distanceUnit: 'mi',
    fuelUsed: 10,
    fuelUnit: 'gal_us',
    totalPaid: 36,
    currency: '$',
    fuelType: 'gasoline',
  });
  assert.equal(badOrder.ok, false);
  if (!badOrder.ok) {
    assert.equal(badOrder.error, 'odometer_order');
    assert.equal(badOrder.field, 'odometerEnd');
  }
});

test('parseNumericField and calculateTrip enforce strict bounds and error codes', () => {
  const comma = parseNumericField(' 3,60 ', 'fuelPrice', 0, 100);
  if (!comma.ok) assert.fail(comma.error);
  assert.equal(comma.value, 3.6);

  const empty = parseNumericField('   ', 'distance', 0.1, 1000);
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'empty');

  for (const bad of ['abc', '1e3', 'NaN', 'Infinity', '30mpg']) {
    const res = parseNumericField(bad, 'economy', 0.1, 500);
    assert.equal(res.ok, false, bad);
    if (!res.ok) assert.equal(res.error, 'invalid_number');
  }

  const nonInt = parseNumericField('2.5', 'passengers', 1, 20, true);
  assert.equal(nonInt.ok, false);
  if (!nonInt.ok) assert.equal(nonInt.error, 'invalid_number');

  const tooMany = calculateTrip({ ...DEFAULT_TRIP_INPUT, passengers: 21 });
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) {
    assert.equal(tooMany.error, 'out_of_range');
    assert.equal(tooMany.field, 'passengers');
  }

  const negPrice = calculateTrip({ ...DEFAULT_TRIP_INPUT, fuelPrice: -1 });
  assert.equal(negPrice.ok, false);
  if (!negPrice.ok) {
    assert.equal(negPrice.error, 'out_of_range');
    assert.equal(negPrice.field, 'fuelPrice');
  }

  assert.equal(formatFixed(-0.0001, 2), '0.00');
  assert.equal(formatFixed(Number.NaN, 2), '—');
});

test('CSV builders generate well-formed headers, rows, and neutralize formula injection', () => {
  const trip = calculateTrip(DEFAULT_TRIP_INPUT);
  if (!trip.ok) assert.fail(trip.error);

  const tripCsv = buildTripCsv(trip.value, {
    ...SAMPLE_CSV_LABELS,
    scenarioNames: {
      ...SAMPLE_CSV_LABELS.scenarioNames,
      baseline: '=SUM(A1:A2)',
    },
  });
  assert.ok(tripCsv.includes('Total trip cost,36.00,$'));
  assert.ok(tripCsv.includes('Cost per person,9.00,$'));
  assert.ok(tripCsv.includes("'=SUM(A1:A2)"));

  const entries: LogResult[] = [];
  const logEntry = calculateActualLog({
    mode: 'distance',
    odometerStart: 0,
    odometerEnd: 0,
    distanceDriven: 300,
    distanceUnit: 'mi',
    fuelUsed: 10,
    fuelUnit: 'gal_us',
    totalPaid: 36,
    currency: '$',
    fuelType: 'gasoline',
  });
  if (!logEntry.ok) assert.fail(logEntry.error);
  entries.push(logEntry.value);

  const logCsv = buildLogCsv(entries, {
    entry: 'Entry',
    distance: 'Distance',
    fuel: 'Fuel',
    mpgUs: 'MPG (US)',
    mpgUk: 'MPG (UK)',
    lPer100km: 'L/100 km',
    kmPerL: 'km/L',
    totalPaid: 'Paid',
    costPerMile: 'Cost/mi',
    costPerKm: 'Cost/km',
    co2Kg: 'CO2',
  });
  const lines = logCsv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[1].startsWith('#1,300.0 mi,10.00 gal (US),30.00,'));
});

test('a three-decimal fuel price is printed with the precision the cost uses', () => {
  const res = calculateTrip({ ...DEFAULT_TRIP_INPUT, fuelPrice: 1.799, fuelPriceUnit: 'L' });
  if (!res.ok) assert.fail(res.error);
  const csv = buildTripCsv(res.value, SAMPLE_CSV_LABELS);
  assert.match(csv, /^Baseline,30\.00,1\.799,/m);
  assert.match(csv, /^Price up,30\.00,2\.299,/m);
});
