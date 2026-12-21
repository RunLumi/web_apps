import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHint,
  buildOutlinePath,
  buildQuizDeck,
  buildSessionSummaryText,
  calculateAccuracyFraction,
  checkAnswer,
  COUNTRIES,
  createSeededRng,
  damerauLevenshtein,
  filterCountries,
  formatCoordinates,
  fuzzyThreshold,
  getCountryByCode,
  getDatasetStats,
  normalizeAnswer,
  projectEquirectangular,
  searchAtlas,
  WORLD_OUTLINES,
} from '../src/apps/country-capital-geography-quiz/geography.ts';

test('dataset has exactly 96 sovereign countries, 40 core, and covers all 6 inhabited continents', () => {
  const stats = getDatasetStats();
  assert.equal(stats.total, 96);
  assert.equal(stats.core, 40);
  assert.equal(stats.byContinent.europe, 24);
  assert.equal(stats.byContinent.asia, 24);
  assert.equal(stats.byContinent.africa, 20);
  assert.equal(stats.byContinent['north-america'], 12);
  assert.equal(stats.byContinent['south-america'], 10);
  assert.equal(stats.byContinent.oceania, 6);

  const codes = new Set<string>();
  for (const country of COUNTRIES) {
    assert.equal(codes.has(country.code), false, `duplicate ISO code: ${country.code}`);
    codes.add(country.code);
    assert.match(country.code, /^[A-Z]{2}$/);
    assert.ok(country.nameEn.trim().length > 0);
    assert.ok(country.nameVi.trim().length > 0);
    assert.ok(country.capitalEn.trim().length > 0);
    assert.ok(country.capitalVi.trim().length > 0);
    assert.match(country.currency, /^[A-Z]{3}$/);
    assert.ok(country.lat >= -90 && country.lat <= 90, `invalid lat for ${country.code}`);
    assert.ok(country.lon >= -180 && country.lon <= 180, `invalid lon for ${country.code}`);
  }
});

test('key tricky world capitals are factually verified', () => {
  assert.equal(getCountryByCode('AU')?.capitalEn, 'Canberra');
  assert.equal(getCountryByCode('CA')?.capitalEn, 'Ottawa');
  assert.equal(getCountryByCode('BR')?.capitalEn, 'Brasília');
  assert.equal(getCountryByCode('CH')?.capitalEn, 'Bern');
  assert.equal(getCountryByCode('TR')?.capitalEn, 'Ankara');
  assert.equal(getCountryByCode('MM')?.capitalEn, 'Naypyidaw');
  assert.equal(getCountryByCode('NG')?.capitalEn, 'Abuja');
  assert.equal(getCountryByCode('TZ')?.capitalEn, 'Dodoma');
  assert.equal(getCountryByCode('CI')?.capitalEn, 'Yamoussoukro');
  assert.equal(getCountryByCode('KZ')?.capitalEn, 'Astana');
  assert.equal(getCountryByCode('NZ')?.capitalEn, 'Wellington');
  assert.equal(getCountryByCode('ZA')?.capitalEn, 'Pretoria');
  assert.equal(getCountryByCode('BO')?.capitalEn, 'Sucre');
  assert.equal(getCountryByCode('LK')?.capitalEn, 'Sri Jayawardenepura Kotte');
});

test('worked example checks match documented results exactly', () => {
  const vn = getCountryByCode('VN')!;
  const au = getCountryByCode('AU')!;
  const us = getCountryByCode('US')!;
  const br = getCountryByCode('BR')!;
  const bo = getCountryByCode('BO')!;

  const vnCheck = checkAnswer('ha noi', vn, 'capital', 'en');
  assert.equal(vnCheck.correct, true);
  assert.equal(vnCheck.exact, true);
  assert.equal(vnCheck.distance, 0);
  assert.equal(formatCoordinates(vn.lat, vn.lon), '21.03° N, 105.85° E');

  const auCheck = checkAnswer('canbera', au, 'capital', 'en');
  assert.equal(auCheck.correct, true);
  assert.equal(auCheck.exact, false);
  assert.equal(auCheck.distance, 1);
  assert.equal(auCheck.threshold, 1);
  assert.equal(formatCoordinates(au.lat, au.lon), '35.28° S, 149.13° E');

  assert.equal(checkAnswer('Washington DC', us, 'capital', 'en').correct, true);
  assert.equal(checkAnswer('Washington', us, 'capital', 'en').correct, true);
  assert.equal(formatCoordinates(us.lat, us.lon), '38.91° N, 77.04° W');

  const brCheck = checkAnswer('Brasilia', br, 'capital', 'en');
  assert.equal(brCheck.correct, true);
  assert.equal(brCheck.exact, true);
  assert.equal(formatCoordinates(br.lat, br.lon), '15.79° S, 47.88° W');

  assert.equal(checkAnswer('La Paz', bo, 'capital', 'en').correct, true);
  assert.equal(checkAnswer('Sucre', bo, 'capital', 'en').correct, true);

  assert.equal(calculateAccuracyFraction(4, 5), 0.8);
});

test('accent-insensitive normalization and fuzzy typo thresholds handle edge cases safely', () => {
  assert.equal(normalizeAnswer('Hà Nội'), 'ha noi');
  assert.equal(normalizeAnswer('Washington, D.C.'), 'washington d c');
  assert.equal(normalizeAnswer("Nuku'alofa"), 'nukualofa');
  assert.equal(normalizeAnswer('Đà Nẵng'), 'da nang');

  assert.equal(fuzzyThreshold(4), 0);
  assert.equal(fuzzyThreshold(5), 1);
  assert.equal(fuzzyThreshold(8), 1);
  assert.equal(fuzzyThreshold(9), 2);
  assert.equal(damerauLevenshtein('brasilia', 'brasliia'), 1);

  // Short capitals must NOT accept typos
  const pe = getCountryByCode('PE')!;
  const no = getCountryByCode('NO')!;
  assert.equal(checkAnswer('Limo', pe, 'capital', 'en').correct, false);
  assert.equal(checkAnswer('Osla', no, 'capital', 'en').correct, false);

  // Empty / punctuation-only answers are flagged empty
  const emptyRes = checkAnswer('   ...  ', pe, 'capital', 'en');
  assert.equal(emptyRes.empty, true);
  assert.equal(emptyRes.correct, false);

  // Multi-capital nations accept recognized seats
  const za = getCountryByCode('ZA')!;
  assert.equal(checkAnswer('Cape Town', za, 'capital', 'en').correct, true);
  assert.equal(checkAnswer('Bloemfontein', za, 'capital', 'en').correct, true);

  const lk = getCountryByCode('LK')!;
  assert.equal(checkAnswer('Colombo', lk, 'capital', 'en').correct, true);
  assert.equal(checkAnswer('Kotte', lk, 'capital', 'en').correct, true);

  // Vietnamese country & capital names accepted
  const gb = getCountryByCode('GB')!;
  assert.equal(checkAnswer('luan don', gb, 'capital', 'vi').correct, true);
  assert.equal(checkAnswer('vuong quoc anh', gb, 'country', 'vi').correct, true);
});

test('region and difficulty filters return exact counts', () => {
  assert.equal(filterCountries('all', 'full96').length, 96);
  assert.equal(filterCountries('all', 'core40').length, 40);
  assert.equal(filterCountries('europe', 'full96').length, 24);
  assert.equal(filterCountries('europe', 'core40').length, 12);
  assert.equal(filterCountries('asia', 'full96').length, 24);
  assert.equal(filterCountries('asia', 'core40').length, 12);
  assert.equal(filterCountries('africa', 'full96').length, 20);
  assert.equal(filterCountries('africa', 'core40').length, 6);
  assert.equal(filterCountries('americas', 'full96').length, 22);
  assert.equal(filterCountries('americas', 'core40').length, 8);
  assert.equal(filterCountries('oceania', 'full96').length, 6);
  assert.equal(filterCountries('oceania', 'core40').length, 2);
});

test('seeded deck generation is deterministic and builds valid 4-option choices', () => {
  const deckA = buildQuizDeck({
    mode: 'country-to-capital',
    region: 'all',
    difficulty: 'full96',
    roundLength: 10,
    rng: createSeededRng(42),
  });
  const deckB = buildQuizDeck({
    mode: 'country-to-capital',
    region: 'all',
    difficulty: 'full96',
    roundLength: 10,
    rng: createSeededRng(42),
  });
  const deckC = buildQuizDeck({
    mode: 'country-to-capital',
    region: 'all',
    difficulty: 'full96',
    roundLength: 10,
    rng: createSeededRng(99),
  });

  assert.equal(deckA.length, 10);
  assert.deepEqual(
    deckA.map((q) => q.country.code),
    deckB.map((q) => q.country.code),
  );
  assert.notDeepEqual(
    deckA.map((q) => q.country.code),
    deckC.map((q) => q.country.code),
  );

  for (const q of deckA) {
    assert.equal(q.options.length, 4);
    const optCodes = new Set(q.options.map((o) => o.code));
    assert.equal(optCodes.size, 4);
    assert.equal(optCodes.has(q.country.code), true);
  }

  // Round length caps cleanly to pool size
  const oceaniaDeck = buildQuizDeck({
    mode: 'blind-map',
    region: 'oceania',
    difficulty: 'core40',
    roundLength: 20,
    blindMapTarget: 'capital',
    rng: createSeededRng(7),
  });
  assert.equal(oceaniaDeck.length, 2);
  assert.equal(oceaniaDeck[0].answerKind, 'capital');
  assert.equal(oceaniaDeck[0].options.length, 4);
});

test('smart missed-countries review deck restricts pool strictly to missed ISO codes', () => {
  const reviewDeck = buildQuizDeck({
    mode: 'country-to-capital',
    region: 'oceania',
    difficulty: 'core40',
    roundLength: 10,
    missedCodes: ['BO', 'FR', 'JP'],
    rng: createSeededRng(2026),
  });
  assert.equal(reviewDeck.length, 3);
  const codes = new Set(reviewDeck.map((q) => q.country.code));
  assert.deepEqual(codes, new Set(['BO', 'FR', 'JP']));
});

test('equirectangular projection, clamping, hints, and world outline paths are valid', () => {
  assert.deepEqual(projectEquirectangular(0, 0, 720, 360), { x: 360, y: 180 });
  assert.deepEqual(projectEquirectangular(-180, 90, 720, 360), { x: 0, y: 0 });
  assert.deepEqual(projectEquirectangular(180, -90, 720, 360), { x: 720, y: 360 });
  assert.deepEqual(projectEquirectangular(500, -120, 720, 360), { x: 720, y: 360 });

  for (const outline of WORLD_OUTLINES) {
    const d = buildOutlinePath(outline, 720, 360);
    assert.ok(d.startsWith('M') && d.endsWith('Z'), `invalid path for ${outline.id}`);
  }

  const vn = getCountryByCode('VN')!;
  const hintEn = buildHint(vn, 'capital', 'en');
  assert.equal(hintEn.firstLetter, 'H');
  assert.equal(hintEn.letterCount, 5);
  assert.equal(hintEn.continent, 'asia');
  assert.equal(hintEn.currency, 'VND');
  assert.equal(hintEn.coordinates, '21.03° N, 105.85° E');
});

test('atlas search matches EN, VI, ISO code, currency, and handles no-result queries', () => {
  assert.equal(searchAtlas('ha noi', 'all', 'full96').some((c) => c.code === 'VN'), true);
  assert.equal(searchAtlas('jpy', 'all', 'full96').some((c) => c.code === 'JP'), true);
  assert.equal(searchAtlas('bac kinh', 'all', 'full96').some((c) => c.code === 'CN'), true);
  assert.equal(searchAtlas('nhat ban', 'asia', 'core40').some((c) => c.code === 'JP'), true);
  assert.equal(searchAtlas('zzzznonexistent', 'all', 'full96').length, 0);

  assert.equal(calculateAccuracyFraction(0, 0), 0);
  assert.equal(calculateAccuracyFraction(10, 5), 1);

  const summary = buildSessionSummaryText({
    title: 'Blind Map Quiz',
    modeLabel: 'Blind Map Pin',
    score: 4,
    total: 5,
    accuracyText: '80%',
    bestStreak: 4,
    bestStreakLabel: 'Best streak',
    reviewLabel: 'Review',
    missedLabels: ['Bolivia (Sucre)'],
  });
  assert.match(summary, /4\/5 \(80%\)/);
  assert.match(summary, /Bolivia \(Sucre\)/);
});
