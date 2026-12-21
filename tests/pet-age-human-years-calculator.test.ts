import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAT_VET_TABLES,
  CHART_MAX_PET_AGE,
  DOG_SIZE_PROFILES,
  DOG_VET_TABLES,
  DNA_MIN_AGE_YEARS,
  PET_PRESETS,
  buildAgingCurveChartData,
  buildConversionChart,
  calculateCatVetAge,
  calculateDogDnaAge,
  calculateDogVetAge,
  calculateExactAgeFromBirthdate,
  calculateMythAge,
  calculatePetAge,
  formatDateInputValue,
  isValidAgeInputs,
  isValidCalendarDate,
  parseDateInput,
} from '../src/apps/pet-age-human-years-calculator/petAge.ts';

test('worked example: 5-year-old Large Dog (Golden Retriever)', () => {
  const res = calculatePetAge({
    species: 'dog',
    dogSize: 'large',
    catLifestyle: 'indoor',
    ageYears: 5,
  });
  assert.ok(res);
  assert.equal(res.vetHumanYears, 36);
  assert.ok(res.dnaHumanYears !== null);
  assert.ok(Math.abs(res.dnaHumanYears - 56.751) < 0.01);
  assert.equal(res.dnaHumanYears.toFixed(1), '56.8');
  assert.equal(res.mythHumanYears, 35);
  assert.equal(res.stage, 'adult');
  assert.equal(res.profile.seniorThresholdYears, 7);
  assert.equal(res.profile.typicalMinYears, 8);
  assert.equal(res.profile.typicalMaxYears, 12);
  assert.equal(res.checkupCadence, 'annual');
  assert.deepEqual(res.nextStage, {
    id: 'senior',
    atYears: 7,
    yearsAway: 2,
  });
});

test('1-year-old puppy contrast vs ×7 myth and DNA formula', () => {
  const res = calculatePetAge({
    species: 'dog',
    dogSize: 'medium',
    catLifestyle: 'indoor',
    ageYears: 1,
  });
  assert.ok(res);
  assert.equal(res.vetHumanYears, 15);
  assert.equal(res.dnaHumanYears, 31);
  assert.equal(res.mythHumanYears, 7);
  assert.equal(res.mythDeltaVsVet, -8);
  assert.equal(res.dnaDeltaVsVet, 16);
  assert.equal(res.stage, 'young-adult');
});

test('dog size curves honor AVMA/AAHA consensus and diverge with size', () => {
  for (const size of ['small', 'medium', 'large', 'giant'] as const) {
    assert.equal(calculateDogVetAge(0, size), 0);
    assert.equal(calculateDogVetAge(1, size), 15);
    assert.equal(calculateDogVetAge(2, size), 24);
    // Monotonically increasing across 0..18
    for (let a = 1; a <= 18; a++) {
      assert.ok(DOG_VET_TABLES[size][a] > DOG_VET_TABLES[size][a - 1]);
    }
  }

  // Size ordering at 10 years old
  const s10 = calculateDogVetAge(10, 'small');
  const m10 = calculateDogVetAge(10, 'medium');
  const l10 = calculateDogVetAge(10, 'large');
  const g10 = calculateDogVetAge(10, 'giant');
  assert.ok(s10 < m10 && m10 < l10 && l10 < g10);
  assert.equal(s10, 56);
  assert.equal(g10, 78);

  // Interpolation at 6 months and 5.5 years (large)
  assert.equal(calculateDogVetAge(0.5, 'small'), 7.5);
  assert.equal(calculateDogVetAge(5.5, 'large'), 40.5);

  // Extrapolation past 18 years uses terminal slope
  assert.equal(calculateDogVetAge(20, 'small'), 96); // 88 + 2*4
  assert.equal(calculateDogVetAge(19, 'giant'), 144); // 137 + 7
});

test('UC San Diego 2020 DNA methylation formula bounds and accuracy', () => {
  assert.equal(calculateDogDnaAge(0), null);
  assert.equal(calculateDogDnaAge(-2), null);
  assert.equal(calculateDogDnaAge(NaN), null);
  assert.equal(calculateDogDnaAge(DNA_MIN_AGE_YEARS), null);
  assert.equal(calculateDogDnaAge(0.1), null);

  assert.equal(calculateDogDnaAge(1), 31);
  assert.ok(Math.abs((calculateDogDnaAge(2) ?? 0) - (16 * Math.log(2) + 31)) < 1e-9);
  assert.ok(Math.abs((calculateDogDnaAge(10) ?? 0) - 67.8414) < 0.01);
  assert.ok((calculateDogDnaAge(0.2) ?? -1) > 0);
});

test('AAFP/AAHA feline life stages and indoor vs outdoor curves', () => {
  const kitten = calculatePetAge({ species: 'cat', dogSize: 'medium', catLifestyle: 'indoor', ageYears: 0.5 });
  assert.ok(kitten);
  assert.equal(kitten.stage, 'kitten');
  assert.equal(kitten.vetHumanYears, 7.5);
  assert.equal(kitten.dnaHumanYears, null);
  assert.equal(kitten.checkupCadence, 'puppy-kitten');

  const young = calculatePetAge({ species: 'cat', dogSize: 'medium', catLifestyle: 'indoor', ageYears: 3 });
  assert.ok(young);
  assert.equal(young.stage, 'young-adult');
  assert.equal(young.vetHumanYears, 28);

  const mature = calculatePetAge({ species: 'cat', dogSize: 'medium', catLifestyle: 'indoor', ageYears: 7 });
  assert.ok(mature);
  assert.equal(mature.stage, 'mature-adult');
  assert.equal(mature.vetHumanYears, 44);
  assert.equal(mature.mythHumanYears, 49);

  const senior = calculatePetAge({ species: 'cat', dogSize: 'medium', catLifestyle: 'indoor', ageYears: 11 });
  assert.ok(senior);
  assert.equal(senior.stage, 'senior');
  assert.equal(senior.checkupCadence, 'biannual');

  const superSenior = calculatePetAge({ species: 'cat', dogSize: 'medium', catLifestyle: 'indoor', ageYears: 16 });
  assert.ok(superSenior);
  assert.equal(superSenior.stage, 'super-senior');
  assert.equal(superSenior.checkupCadence, 'senior-plus');

  // Outdoor ages faster than indoor after age 2
  assert.equal(calculateCatVetAge(1, 'indoor'), 15);
  assert.equal(calculateCatVetAge(1, 'outdoor'), 15);
  assert.equal(calculateCatVetAge(2, 'indoor'), 24);
  assert.equal(calculateCatVetAge(2, 'outdoor'), 24);
  assert.ok(CAT_VET_TABLES.outdoor[10] > CAT_VET_TABLES.indoor[10]);
  assert.equal(CAT_VET_TABLES.indoor[10], 56);
  assert.equal(CAT_VET_TABLES.outdoor[10], 64);
});

test('all 4 presets compute valid results and expected stages', () => {
  assert.equal(PET_PRESETS.length, 4);
  for (const preset of PET_PRESETS) {
    const res = calculatePetAge({
      species: preset.species,
      dogSize: preset.dogSize,
      catLifestyle: preset.catLifestyle,
      ageYears: preset.years + preset.months / 12,
    });
    assert.ok(res);
    assert.ok(res.vetHumanYears > 0);
  }

  // Toy Poodle 10 yr -> senior (small threshold 10)
  const poodle = calculatePetAge({ species: 'dog', dogSize: 'small', catLifestyle: 'indoor', ageYears: 10 });
  assert.equal(poodle?.stage, 'senior');
  assert.equal(poodle?.vetHumanYears, 56);

  // Great Dane 6 yr -> senior (giant threshold 5)
  const dane = calculatePetAge({ species: 'dog', dogSize: 'giant', catLifestyle: 'indoor', ageYears: 6 });
  assert.equal(dane?.stage, 'senior');
  assert.equal(dane?.vetHumanYears, 49);
  assert.equal(DOG_SIZE_PROFILES.giant.seniorThresholdYears, 5);
});

test('age and birthdate validation & birthday countdown math', () => {
  assert.equal(isValidAgeInputs(0, 0), true);
  assert.equal(isValidAgeInputs(5, 6), true);
  assert.equal(isValidAgeInputs(30, 0), true);
  assert.equal(isValidAgeInputs(30, 1), false);
  assert.equal(isValidAgeInputs(-1, 0), false);
  assert.equal(isValidAgeInputs(2, 12), false);
  assert.equal(isValidAgeInputs(2.5, 0), false);
  assert.equal(isValidAgeInputs(NaN, 0), false);

  assert.equal(isValidCalendarDate({ year: 2024, month: 2, day: 29 }), true);
  assert.equal(isValidCalendarDate({ year: 2025, month: 2, day: 29 }), false);
  assert.equal(isValidCalendarDate({ year: 2025, month: 2, day: 30 }), false);
  assert.equal(parseDateInput('2021-06-15')?.month, 6);
  assert.equal(parseDateInput('not-a-date'), null);
  assert.equal(formatDateInputValue({ year: 2026, month: 1, day: 5 }), '2026-01-05');

  const exact = calculateExactAgeFromBirthdate(
    { year: 2021, month: 3, day: 10 },
    { year: 2026, month: 1, day: 1 },
  );
  assert.ok(exact);
  assert.equal(exact.years, 4);
  assert.equal(exact.months, 9);
  assert.equal(exact.days, 22);
  assert.equal(exact.nextBirthdayYears, 5);
  assert.equal(exact.daysUntilNextBirthday, 68); // Jan 1 -> Mar 10 in non-leap 2026 (30+28+10)

  // Leap-day pet birthday in non-leap reference year
  const leapPet = calculateExactAgeFromBirthdate(
    { year: 2024, month: 2, day: 29 },
    { year: 2025, month: 2, day: 27 },
  );
  assert.ok(leapPet);
  assert.equal(leapPet.daysUntilNextBirthday, 1); // Feb 28 in 2025
  assert.equal(leapPet.nextBirthdayYears, 1);

  // Future birthdate and >30 years rejected
  assert.equal(
    calculateExactAgeFromBirthdate(
      { year: 2027, month: 1, day: 1 },
      { year: 2026, month: 1, day: 1 },
    ),
    null,
  );
  assert.equal(
    calculateExactAgeFromBirthdate(
      { year: 1990, month: 1, day: 1 },
      { year: 2026, month: 1, day: 1 },
    ),
    null,
  );
});

test('conversion chart and SVG aging curve data stay well-formed', () => {
  const dogRows = buildConversionChart('dog');
  assert.equal(dogRows.length, CHART_MAX_PET_AGE + 1);
  assert.equal(dogRows[0].small, 0);
  assert.equal(dogRows[0].dna, null);
  assert.equal(dogRows[5].large, 36);
  assert.equal(dogRows[18].myth, 126);

  const catRows = buildConversionChart('cat', 'indoor');
  assert.equal(catRows.length, CHART_MAX_PET_AGE + 1);
  assert.equal(catRows[7].stage, 'mature-adult');
  assert.equal(catRows[11].stage, 'senior');

  const dogChart = buildAgingCurveChartData({
    species: 'dog',
    dogSize: 'large',
    catLifestyle: 'indoor',
    ageYears: 5,
  });
  assert.equal(dogChart.series.length, 6); // 4 sizes + dna + myth
  assert.equal(dogChart.userMarker.clamped, false);
  assert.ok(dogChart.dnaUserMarker !== null);
  assert.ok(dogChart.series.every((s) => s.pathD.startsWith('M ')));

  const clampedDog = buildAgingCurveChartData({
    species: 'dog',
    dogSize: 'giant',
    catLifestyle: 'indoor',
    ageYears: 22,
  });
  assert.equal(clampedDog.userMarker.clamped, true);

  const catChart = buildAgingCurveChartData({
    species: 'cat',
    dogSize: 'medium',
    catLifestyle: 'outdoor',
    ageYears: 4,
  });
  assert.equal(catChart.series.length, 3); // indoor + outdoor + myth
  assert.equal(catChart.dnaUserMarker, null);
});

test('invalid ages return null and myth helper handles edge inputs', () => {
  assert.equal(
    calculatePetAge({ species: 'dog', dogSize: 'small', catLifestyle: 'indoor', ageYears: -1 }),
    null,
  );
  assert.equal(
    calculatePetAge({ species: 'dog', dogSize: 'small', catLifestyle: 'indoor', ageYears: 31 }),
    null,
  );
  assert.equal(
    calculatePetAge({ species: 'cat', dogSize: 'small', catLifestyle: 'indoor', ageYears: Infinity }),
    null,
  );
  assert.equal(calculateMythAge(-5), 0);
  assert.equal(calculateMythAge(0), 0);
  assert.equal(calculateMythAge(8), 56);
});
