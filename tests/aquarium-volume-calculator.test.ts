import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AQUARIUM_PRESETS,
  calculateAquarium,
  CM_PER_INCH,
  convertLengthUnit,
  convertTempUnit,
  DEFAULT_AQUARIUM_INPUT,
  formatHeaterWatts,
  parseDecimal,
  recommendHeater,
  roundUpStandardHeater,
  toFieldValue,
  type AquariumInput,
} from '../src/apps/aquarium-volume-calculator/aquarium.ts';

function approxEqual(actual: number, expected: number, tolerance = 1e-2, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${msg ? `${msg}: ` : ''}expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

test('default 40 gal Breeder matches exact worked example', () => {
  const res = calculateAquarium(DEFAULT_AQUARIUM_INPUT);
  if (!res.ok) assert.fail(res.error);
  const d = res.data;

  approxEqual(d.grossVolume.liters, 169.9, 0.01, 'gross L');
  approxEqual(d.grossVolume.usGal, 44.88, 0.01, 'gross US gal');
  approxEqual(d.grossVolume.ukGal, 37.37, 0.01, 'gross UK gal');

  approxEqual(d.glassDisplacement.liters, 9.04, 0.01, 'glass displacement L');
  approxEqual(d.headroomLoss.liters, 10.2, 0.01, 'headroom loss L');
  approxEqual(d.substrateDisplacement.liters, 20.41, 0.01, 'substrate displacement L');

  approxEqual(d.netVolume.liters, 130.25, 0.01, 'net L');
  approxEqual(d.netVolume.usGal, 34.41, 0.01, 'net US gal');
  approxEqual(d.netVolume.ukGal, 28.65, 0.01, 'net UK gal');

  approxEqual(d.glassWeight.kg, 22.6, 0.01, 'glass kg');
  approxEqual(d.glassWeight.lb, 49.83, 0.02, 'glass lb');
  approxEqual(d.waterWeight.kg, 130.25, 0.01, 'water kg');
  approxEqual(d.waterWeight.lb, 287.15, 0.02, 'water lb');
  approxEqual(d.substrateWeight.kg, 30.61, 0.01, 'substrate kg');
  approxEqual(d.substrateWeight.lb, 67.49, 0.02, 'substrate lb');
  approxEqual(d.totalWeight.kg, 183.46, 0.02, 'total kg');
  approxEqual(d.totalWeight.lb, 404.47, 0.03, 'total lb');

  approxEqual(d.heater.deltaTC, 5.0, 0.001, 'deltaT C');
  approxEqual(d.heater.deltaTF, 9.0, 0.001, 'deltaT F');
  approxEqual(d.heater.rawWatts, 130.25, 0.1, 'raw heater W');
  assert.equal(d.heater.recommendedWatts, 150);
  assert.equal(d.heater.splitRecommended, false);
  assert.equal(d.isApproxFormula, false);
});

test('volume conservation holds across all four tank shapes', () => {
  const cases: AquariumInput[] = [
    DEFAULT_AQUARIUM_INPUT,
    {
      ...DEFAULT_AQUARIUM_INPUT,
      shape: 'cube',
      units: 'metric',
      length: 45,
      glassThicknessMm: 8,
      headroom: 2,
      substrateDepth: 4,
      roomTemp: 20,
      targetTemp: 25,
    },
    {
      ...DEFAULT_AQUARIUM_INPUT,
      shape: 'cylinder',
      units: 'metric',
      diameter: 50,
      height: 60,
      glassThicknessMm: 8,
      headroom: 3,
      substrateDepth: 5,
      roomTemp: 20,
      targetTemp: 25,
    },
    {
      ...DEFAULT_AQUARIUM_INPUT,
      shape: 'bowfront',
      units: 'imperial',
      length: 36,
      width: 14,
      bowDepth: 4,
      height: 21,
      glassThicknessMm: 8,
      headroom: 1.5,
      substrateDepth: 2,
    },
  ];

  for (const input of cases) {
    const res = calculateAquarium(input);
    if (!res.ok) assert.fail(`${input.shape}: ${res.error}`);
    const d = res.data;

    approxEqual(
      d.innerCapacity.liters + d.glassDisplacement.liters,
      d.grossVolume.liters,
      1e-6,
      `${input.shape} outer conservation`,
    );
    approxEqual(
      d.netVolume.liters + d.headroomLoss.liters + d.substrateDisplacement.liters,
      d.innerCapacity.liters,
      1e-6,
      `${input.shape} inner conservation`,
    );
    assert.equal(d.isApproxFormula, input.shape === 'bowfront');
  }
});

test('bowfront reduces to rectangular when bowDepth is 0 and expands when > 0', () => {
  const rect = calculateAquarium(DEFAULT_AQUARIUM_INPUT);
  if (!rect.ok) assert.fail(rect.error);

  const flatBow = calculateAquarium({
    ...DEFAULT_AQUARIUM_INPUT,
    shape: 'bowfront',
    bowDepth: 0,
  });
  if (!flatBow.ok) assert.fail(flatBow.error);

  approxEqual(flatBow.data.grossVolume.liters, rect.data.grossVolume.liters, 1e-6);
  approxEqual(flatBow.data.netVolume.liters, rect.data.netVolume.liters, 1e-6);
  approxEqual(flatBow.data.glassWeight.kg, rect.data.glassWeight.kg, 1e-6);
  assert.equal(flatBow.data.isApproxFormula, true);

  const bowed = calculateAquarium({
    ...DEFAULT_AQUARIUM_INPUT,
    shape: 'bowfront',
    bowDepth: 4,
  });
  if (!bowed.ok) assert.fail(bowed.error);
  // Extra area = (2/3) * L * b => extra gross vol in cm³ = (2/3) * (36*2.54) * (4*2.54) * (16*2.54)
  const expectedExtraL =
    ((2 / 3) * (36 * CM_PER_INCH) * (4 * CM_PER_INCH) * (16 * CM_PER_INCH)) / 1000;
  approxEqual(bowed.data.grossVolume.liters - rect.data.grossVolume.liters, expectedExtraL, 1e-4);
});

test('cube uses side length for all three dimensions', () => {
  const res = calculateAquarium({
    ...DEFAULT_AQUARIUM_INPUT,
    shape: 'cube',
    units: 'metric',
    length: 50,
    width: 10, // ignored
    height: 10, // ignored
    glassThicknessMm: 0,
    headroom: 0,
    substrateDepth: 0,
    roomTemp: 20,
    targetTemp: 25,
  });
  if (!res.ok) assert.fail(res.error);
  approxEqual(res.data.grossVolume.liters, 125, 1e-6);
  approxEqual(res.data.netVolume.liters, 125, 1e-6);
  approxEqual(res.data.glassWeight.kg, 0, 1e-6);
});

test('cylinder volume matches pi * r^2 * h', () => {
  const res = calculateAquarium({
    ...DEFAULT_AQUARIUM_INPUT,
    shape: 'cylinder',
    units: 'metric',
    diameter: 40,
    height: 50,
    glassThicknessMm: 10, // 1 cm
    headroom: 0,
    substrateDepth: 0,
    roomTemp: 20,
    targetTemp: 25,
  });
  if (!res.ok) assert.fail(res.error);
  const expectedGrossL = (Math.PI * 20 * 20 * 50) / 1000;
  const expectedNetL = (Math.PI * 19 * 19 * 49) / 1000;
  approxEqual(res.data.grossVolume.liters, expectedGrossL, 1e-5);
  approxEqual(res.data.netVolume.liters, expectedNetL, 1e-5);
});

test('imperial and metric inputs produce identical physical results', () => {
  const imp = calculateAquarium(DEFAULT_AQUARIUM_INPUT);
  if (!imp.ok) assert.fail(imp.error);

  const met = calculateAquarium({
    ...DEFAULT_AQUARIUM_INPUT,
    units: 'metric',
    length: convertLengthUnit(DEFAULT_AQUARIUM_INPUT.length, 'imperial', 'metric'),
    width: convertLengthUnit(DEFAULT_AQUARIUM_INPUT.width, 'imperial', 'metric'),
    height: convertLengthUnit(DEFAULT_AQUARIUM_INPUT.height, 'imperial', 'metric'),
    headroom: convertLengthUnit(DEFAULT_AQUARIUM_INPUT.headroom, 'imperial', 'metric'),
    substrateDepth: convertLengthUnit(DEFAULT_AQUARIUM_INPUT.substrateDepth, 'imperial', 'metric'),
    roomTemp: convertTempUnit(DEFAULT_AQUARIUM_INPUT.roomTemp, 'imperial', 'metric'),
    targetTemp: convertTempUnit(DEFAULT_AQUARIUM_INPUT.targetTemp, 'imperial', 'metric'),
  });
  if (!met.ok) assert.fail(met.error);

  approxEqual(imp.data.grossVolume.liters, met.data.grossVolume.liters, 1e-6);
  approxEqual(imp.data.netVolume.liters, met.data.netVolume.liters, 1e-6);
  approxEqual(imp.data.glassWeight.kg, met.data.glassWeight.kg, 1e-6);
  approxEqual(imp.data.totalWeight.kg, met.data.totalWeight.kg, 1e-6);
  approxEqual(imp.data.heater.rawWatts, met.data.heater.rawWatts, 1e-6);
  assert.equal(imp.data.heater.recommendedWatts, met.data.heater.recommendedWatts);
});

test('saltwater density 1.025 increases water weight without changing volume', () => {
  const fresh = calculateAquarium({ ...DEFAULT_AQUARIUM_INPUT, waterType: 'freshwater' });
  const salt = calculateAquarium({ ...DEFAULT_AQUARIUM_INPUT, waterType: 'saltwater' });
  if (!fresh.ok) assert.fail(fresh.error);
  if (!salt.ok) assert.fail(salt.error);

  approxEqual(salt.data.netVolume.liters, fresh.data.netVolume.liters, 1e-6);
  approxEqual(salt.data.waterWeight.kg, fresh.data.waterWeight.kg * 1.025, 1e-5);
  approxEqual(salt.data.glassWeight.kg, fresh.data.glassWeight.kg, 1e-6);
  approxEqual(salt.data.substrateWeight.kg, fresh.data.substrateWeight.kg, 1e-6);
  assert.ok(salt.data.totalWeight.lb > fresh.data.totalWeight.lb);
});

test('all presets calculate cleanly', () => {
  for (const preset of AQUARIUM_PRESETS) {
    const res = calculateAquarium({
      ...DEFAULT_AQUARIUM_INPUT,
      shape: preset.shape,
      units: preset.units,
      length: preset.length,
      width: preset.width,
      height: preset.height,
      glassThicknessMm: preset.glassThicknessMm,
      headroom: preset.headroom,
      substrateDepth: preset.substrateDepth,
      roomTemp: preset.units === 'metric' ? 20 : 69,
      targetTemp: preset.units === 'metric' ? 25 : 78,
    });
    if (!res.ok) assert.fail(`${preset.id}: ${res.error}`);
    assert.ok(res.data.netVolume.liters > 0);
    assert.ok(res.data.totalWeight.kg > res.data.waterWeight.kg);
  }
});

test('heater sizing rounds to standard sizes and flags split recommendations', () => {
  assert.equal(roundUpStandardHeater(0), 0);
  assert.equal(roundUpStandardHeater(18), 25);
  assert.equal(roundUpStandardHeater(25), 25);
  assert.equal(roundUpStandardHeater(32), 50);
  assert.equal(roundUpStandardHeater(65), 75);
  assert.equal(roundUpStandardHeater(130.25), 150);
  assert.equal(roundUpStandardHeater(240), 250);
  assert.equal(roundUpStandardHeater(350), 400);
  assert.equal(roundUpStandardHeater(450), 500);

  const noHeat = recommendHeater(100, -2);
  assert.equal(noHeat.recommendedWatts, 0);
  assert.equal(noHeat.splitRecommended, false);

  const large = recommendHeater(250, 5); // 250 W raw -> split tip true
  assert.equal(large.recommendedWatts, 250);
  assert.equal(large.splitRecommended, true);
  assert.equal(large.splitHeaterCount, 2);
  assert.equal(large.splitHeaterWatts, 150);
  assert.equal(large.exceedsSingleMax, false);

  const huge = recommendHeater(600, 5); // 600 W raw -> > 500 W single max
  assert.equal(huge.exceedsSingleMax, true);
  assert.equal(huge.splitRecommended, true);
  assert.equal(huge.splitHeaterCount, 2);
  assert.equal(huge.splitHeaterWatts, 300);
  assert.equal(huge.recommendedWatts, 600);
});

test('validation rejects invalid dimensions, thick glass, no water depth, and bad temps', () => {
  const zeroDim = calculateAquarium({ ...DEFAULT_AQUARIUM_INPUT, length: 0 });
  assert.equal(zeroDim.ok, false);
  if (!zeroDim.ok) assert.equal(zeroDim.error, 'invalid_dimensions');

  const negDim = calculateAquarium({ ...DEFAULT_AQUARIUM_INPUT, shape: 'cylinder', diameter: -10 });
  assert.equal(negDim.ok, false);
  if (!negDim.ok) assert.equal(negDim.error, 'invalid_dimensions');

  const tooLarge = calculateAquarium({
    ...DEFAULT_AQUARIUM_INPUT,
    units: 'metric',
    length: 1200,
    roomTemp: 20,
    targetTemp: 25,
  });
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) assert.equal(tooLarge.error, 'dimensions_too_large');

  const badBow = calculateAquarium({
    ...DEFAULT_AQUARIUM_INPUT,
    shape: 'bowfront',
    length: 20,
    bowDepth: 15,
  });
  assert.equal(badBow.ok, false);
  if (!badBow.ok) assert.equal(badBow.error, 'invalid_bow_depth');

  const badGlass = calculateAquarium({ ...DEFAULT_AQUARIUM_INPUT, glassThicknessMm: 150 });
  assert.equal(badGlass.ok, false);
  if (!badGlass.ok) assert.equal(badGlass.error, 'invalid_glass_thickness');

  const wallThick = calculateAquarium({
    ...DEFAULT_AQUARIUM_INPUT,
    units: 'metric',
    length: 10,
    width: 10,
    height: 10,
    glassThicknessMm: 50, // 5 cm each side => innerL = 0
    roomTemp: 20,
    targetTemp: 25,
  });
  assert.equal(wallThick.ok, false);
  if (!wallThick.ok) assert.equal(wallThick.error, 'wall_too_thick');

  const badHeadroom = calculateAquarium({ ...DEFAULT_AQUARIUM_INPUT, headroom: -1 });
  assert.equal(badHeadroom.ok, false);
  if (!badHeadroom.ok) assert.equal(badHeadroom.error, 'invalid_headroom');

  const badSubstrate = calculateAquarium({ ...DEFAULT_AQUARIUM_INPUT, substrateDepth: -1 });
  assert.equal(badSubstrate.ok, false);
  if (!badSubstrate.ok) assert.equal(badSubstrate.error, 'invalid_substrate');

  const noWater = calculateAquarium({
    ...DEFAULT_AQUARIUM_INPUT,
    headroom: 8,
    substrateDepth: 9,
  });
  assert.equal(noWater.ok, false);
  if (!noWater.ok) assert.equal(noWater.error, 'no_water_depth');

  const badTemp = calculateAquarium({ ...DEFAULT_AQUARIUM_INPUT, targetTemp: 200 });
  assert.equal(badTemp.ok, false);
  if (!badTemp.ok) assert.equal(badTemp.error, 'invalid_temperature');
});

test('comma-decimal locales read a comma or a point as decimal and grouped points as thousands', () => {
  assert.equal(parseDecimal('1,5', ','), 1.5);
  assert.equal(parseDecimal('1.5', ','), 1.5);
  assert.equal(parseDecimal('1.000', ','), 1000);
  assert.equal(parseDecimal('1 000,5', ','), 1000.5);
  assert.equal(parseDecimal('0.125', ','), 0.125);
  assert.equal(parseDecimal('-4,5', ','), -4.5);
});

test('point-decimal locales accept a comma only as a thousands separator', () => {
  assert.equal(parseDecimal('1.5', '.'), 1.5);
  assert.equal(parseDecimal('1,000', '.'), 1000);
  assert.ok(Number.isNaN(parseDecimal('1,5', '.')));
});

test('unreadable field text is rejected', () => {
  for (const raw of ['', '  ', 'abc', '1,2,3', '1 5', '12cm', '1e3', 'Infinity']) {
    assert.ok(Number.isNaN(parseDecimal(raw, ',')), raw);
    assert.ok(Number.isNaN(parseDecimal(raw, '.')), raw);
  }
});

test('field values read back unchanged in both notations', () => {
  for (const value of [0, 1.5, 1.125, 91.44, 1000, -20]) {
    assert.equal(parseDecimal(toFieldValue(value, ','), ','), value);
    assert.equal(parseDecimal(toFieldValue(value, '.'), '.'), value);
  }
});

test('a bowfront deeper than the size limit reports the size limit', () => {
  const input: AquariumInput = {
    ...DEFAULT_AQUARIUM_INPUT,
    shape: 'bowfront',
    units: 'metric',
    length: 500,
    width: 990,
    height: 50,
    bowDepth: 10,
    roomTemp: 20,
    targetTemp: 25,
  };
  assert.equal(calculateAquarium(input).ok, true);
  const over = calculateAquarium({ ...input, width: 998 });
  assert.equal(over.ok === false && over.error, 'dimensions_too_large');
  const bulge = calculateAquarium({ ...input, width: 40, bowDepth: 251 });
  assert.equal(bulge.ok === false && bulge.error, 'invalid_bow_depth');
});

test('heater text names the heaters to buy, not a total no single heater has', () => {
  const text = (liters: number, deltaC: number) =>
    formatHeaterWatts(recommendHeater(liters, deltaC), 'W', String);
  assert.equal(text(130, 5), '150 W');
  assert.equal(text(500, 5), '500 W');
  assert.equal(text(501, 5), '2×300 W');
  assert.equal(text(683, 5), '3×250 W');
  assert.equal(text(100, -2), '0 W');
});
