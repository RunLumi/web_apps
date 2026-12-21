import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BATCH_PRESETS,
  calculateBatch,
  calculateBottleCounts,
  clonePresetIngredients,
  convertOutputUnit,
  DEFAULT_BATCH_INPUT,
  detectCitrusType,
  estimateDensityGPerMl,
  estimateFreezingPointC,
  fromMl,
  ML_PER_CL,
  ML_PER_DASH,
  ML_PER_OZ,
  ML_PER_PART,
  toMl,
} from '../src/apps/cocktail-batch-party-scaler/batch.ts';

test('default Margarita worked example matches verified numbers', () => {
  const result = calculateBatch(DEFAULT_BATCH_INPUT);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  const d = result.data;
  assert.equal(d.servings, 24);
  assert.equal(Math.round(d.undilutedBatchMl), 2839);
  assert.equal(Math.round(d.dilutionWaterMl), 795);
  assert.equal(Math.round(d.finalServedTotalMl), 3634);
  assert.equal(Math.round(d.perServingTotalMl), 151);

  assert.ok(Math.abs(d.effectiveDilutionRatio - 0.21875) < 1e-6);
  assert.ok(Math.abs(d.servedAbvPercent - 21.484375) < 1e-4);
  assert.ok(Math.abs(d.servedBrix - 8.2779) < 1e-2);
  assert.ok(Math.abs(d.servedAcidPercent - 1.2103) < 1e-2);
  assert.ok(d.sugarToAcidRatio !== null && Math.abs(d.sugarToAcidRatio - 6.84) < 0.05);
  assert.equal(d.estimatedFreezingPointC, -13.3);
  assert.equal(d.freezerStatus, 'slushy');
  assert.equal(d.balanceProfile, 'tart');

  // Bottle shopping list checks
  const tequila = d.ingredients.find((i) => i.id === 'tequila');
  assert.ok(tequila && tequila.bottles);
  assert.equal(Math.round(tequila.totalMl), 1420);
  assert.equal(tequila.bottles.count750ml, 2);
  assert.equal(tequila.bottles.count1000ml, 2);
  assert.equal(tequila.bottles.count1750ml, 1);

  const cointreau = d.ingredients.find((i) => i.id === 'cointreau');
  assert.ok(cointreau && cointreau.bottles);
  assert.equal(Math.round(cointreau.totalMl), 532);
  assert.equal(cointreau.bottles.count750ml, 1);

  // Citrus yield check
  assert.equal(d.citrusSummary.length, 1);
  assert.equal(d.citrusSummary[0].citrusType, 'lime');
  assert.equal(d.citrusSummary[0].fruitCount, 29);

  // Ice bag check
  assert.ok(Math.abs(d.ice.servingIceLb - 15.6) < 1e-6);
  assert.ok(Math.abs(d.ice.chillingIceLb - 7.9948) < 0.01);
  assert.ok(Math.abs(d.ice.totalIceLb - 23.5948) < 0.01);
  assert.equal(d.ice.bags5Lb, 5);
  assert.equal(d.ice.bags7Lb, 4);
  assert.equal(d.ice.bags2Kg, 6);
});

test('all 11 classic bartender presets calculate cleanly', () => {
  assert.ok(BATCH_PRESETS.length >= 10);
  assert.equal(BATCH_PRESETS.length, 11);

  for (const preset of BATCH_PRESETS) {
    const res = calculateBatch({
      recipeName: preset.id,
      technique: preset.technique,
      dilutionPercent: preset.dilutionPercent,
      scaleMode: 'servings',
      guests: 8,
      drinksPerGuest: 2,
      targetVolume: 5,
      targetVolumeUnit: 'l',
      wasteBufferPercent: 5,
      chillingMethod: 'fridge',
      ingredients: clonePresetIngredients(preset),
    });
    assert.equal(res.ok, true, `Preset ${preset.id} should succeed`);
    if (!res.ok) continue;
    assert.ok(res.data.finalServedTotalMl > 0);
    assert.ok(res.data.servedAbvPercent >= 0 && res.data.servedAbvPercent <= 100);
    assert.equal(res.data.ice.chillingIceLb, 0);
  }
});

test('sparkling toppers are never pre-diluted and preserve carbonation flag', () => {
  const spritz = BATCH_PRESETS.find((p) => p.id === 'aperol-spritz');
  assert.ok(spritz);

  const res = calculateBatch({
    ...DEFAULT_BATCH_INPUT,
    recipeName: 'Aperol Spritz',
    technique: spritz.technique,
    dilutionPercent: 10,
    guests: 10,
    drinksPerGuest: 1,
    wasteBufferPercent: 0,
    ingredients: clonePresetIngredients(spritz),
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  // Only Aperol (2 oz) is batchable; Prosecco (3 oz) + Soda (1 oz) = 4 oz topper
  const expectedBatchablePerDrink = 2 * ML_PER_OZ;
  const expectedTopperPerDrink = 4 * ML_PER_OZ;
  assert.ok(Math.abs(res.data.perServingBatchableMl - expectedBatchablePerDrink) < 1e-6);
  assert.ok(Math.abs(res.data.perServingTopperMl - expectedTopperPerDrink) < 1e-6);
  assert.ok(Math.abs(res.data.perServingDilutionMl - expectedBatchablePerDrink * 0.1) < 1e-6);
  assert.equal(res.data.hasSparklingToppers, true);
  assert.equal(res.data.balanceProfile, 'sessionable_fizzy');
});

test('target volume scaling hits exact dispenser capacity', () => {
  const negroni = BATCH_PRESETS.find((p) => p.id === 'negroni');
  assert.ok(negroni);

  const res = calculateBatch({
    ...DEFAULT_BATCH_INPUT,
    recipeName: 'Negroni',
    technique: 'stirred',
    dilutionPercent: 20,
    scaleMode: 'targetVolume',
    targetVolume: 5,
    targetVolumeUnit: 'l',
    wasteBufferPercent: 0,
    ingredients: clonePresetIngredients(negroni),
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.ok(Math.abs(res.data.finalServedTotalMl - 5000) < 1e-6);
  // 20% dilution of 1:1:1 Negroni (40+24+16 = 80% / 3 = 26.67% undiluted -> /1.2 = 22.22% ABV)
  assert.ok(Math.abs(res.data.servedAbvPercent - 22.2222) < 0.01);
});

test('pour/spill waste buffer scales volumes and bottles without changing ABV', () => {
  const base = calculateBatch({ ...DEFAULT_BATCH_INPUT, wasteBufferPercent: 0 });
  const buffered = calculateBatch({ ...DEFAULT_BATCH_INPUT, wasteBufferPercent: 10 });
  assert.equal(base.ok, true);
  assert.equal(buffered.ok, true);
  if (!base.ok || !buffered.ok) return;

  assert.ok(Math.abs(buffered.data.finalServedTotalMl - base.data.finalServedTotalMl * 1.1) < 1e-6);
  assert.ok(Math.abs(buffered.data.servedAbvPercent - base.data.servedAbvPercent) < 1e-6);
});

test('unit conversions, density, bottles, freezing point, and citrus detection', () => {
  assert.ok(Math.abs(toMl(1, 'oz') - ML_PER_OZ) < 1e-9);
  assert.equal(toMl(3, 'cl'), 3 * ML_PER_CL);
  assert.equal(toMl(2, 'dash'), 2 * ML_PER_DASH);
  assert.equal(toMl(1, 'part'), ML_PER_PART);
  assert.ok(Math.abs(fromMl(1000, 'l') - 1) < 1e-9);
  assert.ok(Math.abs(convertOutputUnit(4, 'cups', 'quarts') - 1) < 1e-4);

  // Water = 1.000 g/ml; 40% spirit < 1.0; 50°Bx syrup > 1.2
  assert.equal(estimateDensityGPerMl(0, 0), 1);
  assert.ok(estimateDensityGPerMl(40, 0) < 0.96);
  assert.ok(estimateDensityGPerMl(0, 50) > 1.2);

  // Freezing point check: Old Fashioned stirred (high ABV) vs spritz
  assert.ok(estimateFreezingPointC(37.5, 5) < -18);
  assert.ok(estimateFreezingPointC(8, 6) > -10);

  // Bottle optimizer
  const b1 = calculateBottleCounts(1700);
  assert.equal(b1.count750ml, 3);
  assert.equal(b1.count1000ml, 2);
  assert.equal(b1.count1750ml, 1);
  assert.equal(b1.bestSizeMl, 1750);
  assert.equal(b1.wasteMl, 50);

  // Citrus auto-detection
  assert.equal(detectCitrusType('Fresh lime juice'), 'lime');
  assert.equal(detectCitrusType('Lemon juice'), 'lemon');
  assert.equal(detectCitrusType('Fresh orange juice'), 'orange');
  assert.equal(detectCitrusType('Orange liqueur'), null);
  assert.equal(detectCitrusType('Pink grapefruit juice'), 'grapefruit');
});

test('input validation rejects invalid bounds with explicit error codes', () => {
  assert.deepEqual(calculateBatch({ ...DEFAULT_BATCH_INPUT, ingredients: [] }), {
    ok: false,
    error: 'empty_ingredients',
  });

  assert.deepEqual(calculateBatch({ ...DEFAULT_BATCH_INPUT, guests: 0 }), {
    ok: false,
    error: 'invalid_guests',
  });

  assert.deepEqual(calculateBatch({ ...DEFAULT_BATCH_INPUT, guests: 600 }), {
    ok: false,
    error: 'invalid_guests',
  });

  assert.deepEqual(calculateBatch({ ...DEFAULT_BATCH_INPUT, drinksPerGuest: 0.2 }), {
    ok: false,
    error: 'invalid_drinks_per_guest',
  });

  assert.deepEqual(
    calculateBatch({
      ...DEFAULT_BATCH_INPUT,
      scaleMode: 'targetVolume',
      targetVolume: 0,
    }),
    {
      ok: false,
      error: 'invalid_target_volume',
    },
  );

  assert.deepEqual(
    calculateBatch({
      ...DEFAULT_BATCH_INPUT,
      scaleMode: 'targetVolume',
      targetVolume: 250,
      targetVolumeUnit: 'l',
    }),
    {
      ok: false,
      error: 'invalid_target_volume',
    },
  );

  assert.deepEqual(calculateBatch({ ...DEFAULT_BATCH_INPUT, dilutionPercent: 50 }), {
    ok: false,
    error: 'invalid_dilution',
  });

  assert.deepEqual(calculateBatch({ ...DEFAULT_BATCH_INPUT, wasteBufferPercent: 30 }), {
    ok: false,
    error: 'invalid_waste_buffer',
  });

  const zeroIngredients = clonePresetIngredients(BATCH_PRESETS[0]).map((i) => ({ ...i, amount: 0 }));
  assert.deepEqual(calculateBatch({ ...DEFAULT_BATCH_INPUT, ingredients: zeroIngredients }), {
    ok: false,
    error: 'zero_recipe_volume',
  });

  const badAbv = clonePresetIngredients(BATCH_PRESETS[0]);
  badAbv[0].abvPercent = 120;
  assert.deepEqual(calculateBatch({ ...DEFAULT_BATCH_INPUT, ingredients: badAbv }), {
    ok: false,
    error: 'invalid_ingredient_abv',
  });

  const badBrix = clonePresetIngredients(BATCH_PRESETS[0]);
  badBrix[0].brix = 95;
  assert.deepEqual(calculateBatch({ ...DEFAULT_BATCH_INPUT, ingredients: badBrix }), {
    ok: false,
    error: 'invalid_ingredient_brix',
  });

  const badAcid = clonePresetIngredients(BATCH_PRESETS[0]);
  badAcid[0].acidPercent = 12;
  assert.deepEqual(calculateBatch({ ...DEFAULT_BATCH_INPUT, ingredients: badAcid }), {
    ok: false,
    error: 'invalid_ingredient_acid',
  });
});
