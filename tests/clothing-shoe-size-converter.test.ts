import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APPAREL_CATEGORIES,
  CM_PER_INCH,
  GLOVES_ROWS,
  HATS_ROWS,
  JEANS_WAIST_ROWS,
  KIDS_SHOES_ROWS,
  MENS_SHOES_ROWS,
  MENS_SUITS_ROWS,
  MENS_TOPS_ROWS,
  WOMENS_SHOES_ROWS,
  WOMENS_TOPS_ROWS,
  buildSizeCardSummary,
  cmToIn,
  findBySystemValue,
  findClosestByCm,
  findClosestByIn,
  formatMondopointMm,
  getAthleticHalfSizeUp,
  getCategorySpec,
  getUniqueSystemOptions,
  inToCm,
  roundTo,
} from '../src/apps/clothing-shoe-size-converter/sizing.ts';

test('cmToIn and inToCm convert accurately and round-trip', () => {
  assert.equal(CM_PER_INCH, 2.54);
  assert.equal(roundTo(cmToIn(27.0), 2), 10.63);
  assert.equal(roundTo(cmToIn(24.0), 2), 9.45);
  assert.equal(roundTo(inToCm(10.0), 2), 25.4);
  assert.equal(roundTo(inToCm(cmToIn(57.0)), 4), 57.0);
});

test('all 8 apparel categories and both accessory specs are structurally complete', () => {
  assert.equal(APPAREL_CATEGORIES.length, 8);

  const specs = [
    ...APPAREL_CATEGORIES.filter((c) => c !== 'hats-gloves').map((c) => getCategorySpec(c)),
    getCategorySpec('hats-gloves', 'hats'),
    getCategorySpec('hats-gloves', 'gloves'),
  ];

  for (const spec of specs) {
    assert.ok(spec.rows.length >= 6, `${spec.id} should have at least 6 rows`);
    assert.ok(spec.defaultRowIndex >= 0 && spec.defaultRowIndex < spec.rows.length);
    assert.ok(spec.systems.includes(spec.defaultSystem));

    let prevCm = -Infinity;
    for (const row of spec.rows) {
      assert.ok(row.cm > prevCm, `${spec.id} rows must strictly increase in cm`);
      prevCm = row.cm;
      for (const sys of spec.systems) {
        assert.ok(
          row.values[sys] !== undefined && row.values[sys] !== '',
          `${spec.id} row ${row.id} missing value for ${sys}`,
        );
      }
    }
  }
});

test('worked example: mens 27.0 cm foot length matches US 9, UK 8.5, EU 42.5, JP 27.0 and athletic US 9.5', () => {
  const rowByCm = findClosestByCm(MENS_SHOES_ROWS, 27.0);
  assert.ok(rowByCm !== null);
  assert.equal(rowByCm.values.us, '9');
  assert.equal(rowByCm.values.uk, '8.5');
  assert.equal(rowByCm.values.eu, '42.5');
  assert.equal(rowByCm.values.jp, '27.0');
  assert.equal(rowByCm.inches, 10.63);
  assert.equal(formatMondopointMm(rowByCm.cm), 270);

  const rowByIn = findClosestByIn(MENS_SHOES_ROWS, 10.63);
  assert.equal(rowByIn?.id, rowByCm.id);

  const rowByEu = findBySystemValue(MENS_SHOES_ROWS, 'eu', '42.5');
  assert.equal(rowByEu?.id, rowByCm.id);

  const athletic = getAthleticHalfSizeUp('mens-shoes', rowByCm);
  assert.ok(athletic !== null);
  assert.equal(athletic.values.us, '9.5');
  assert.equal(athletic.values.uk, '9');
  assert.equal(athletic.values.eu, '43');
  assert.equal(athletic.values.jp, '27.5');
});

test('womens shoes, kids shoes, tops, dresses, jeans, suits, hats, and gloves lookups work two-way', () => {
  const wShoe = findClosestByCm(WOMENS_SHOES_ROWS, 24.0);
  assert.equal(wShoe?.values.us, '7');
  assert.equal(wShoe?.values.uk, '5');
  assert.equal(wShoe?.values.eu, '38');
  assert.equal(wShoe?.values.jp, '24.0');

  const kShoe = findBySystemValue(KIDS_SHOES_ROWS, 'us', '1Y');
  assert.equal(kShoe?.values.uk, '13');
  assert.equal(kShoe?.values.eu, '32');
  assert.equal(kShoe?.cm, 20.0);

  const mTop = findBySystemValue(MENS_TOPS_ROWS, 'alpha', 'm');
  assert.equal(mTop?.values.usUk, '38');
  assert.equal(mTop?.values.eu, '48');
  assert.equal(mTop?.values.jp, 'L');

  const wTop = findBySystemValue(WOMENS_TOPS_ROWS, 'it', '42');
  assert.equal(wTop?.values.alpha, 'M');
  assert.equal(wTop?.values.us, '6');
  assert.equal(wTop?.values.uk, '10');
  assert.equal(wTop?.values.eu, '38');
  assert.equal(wTop?.values.fr, '40');
  assert.equal(wTop?.values.jp, '11');

  const jeans = findBySystemValue(JEANS_WAIST_ROWS, 'in', '32');
  assert.equal(jeans?.values.eu, '48');
  assert.equal(jeans?.values.alpha, 'M');
  assert.equal(jeans?.values.us, '32');

  const suit = findBySystemValue(MENS_SUITS_ROWS, 'usUk', '40');
  assert.equal(suit?.values.eu, '50');
  assert.equal(suit?.values.it, '50');
  assert.equal(suit?.values.fr, '50');
  assert.equal(suit?.values.jp, 'L');

  const hat = findBySystemValue(HATS_ROWS, 'eu', '57');
  assert.equal(hat?.values.alpha, 'M');
  assert.equal(hat?.values.us, '7 1/8');
  assert.equal(hat?.values.uk, '7');

  const glove = findClosestByIn(GLOVES_ROWS, 8.5);
  assert.equal(glove?.values.alpha, 'M');
  assert.equal(glove?.values.us, '8.5');
});

test('boundary cases and athletic half-size-up edge conditions', () => {
  assert.equal(findClosestByCm(MENS_SHOES_ROWS, 24.0)?.values.us, '6');
  assert.equal(findClosestByCm(MENS_SHOES_ROWS, 32.0)?.values.us, '14');
  // Slight tolerance just outside table range resolves to endpoint
  assert.equal(findClosestByCm(MENS_SHOES_ROWS, 23.4)?.values.us, '6');
  assert.equal(findClosestByCm(MENS_SHOES_ROWS, 32.5)?.values.us, '14');

  // Largest mens size (US 14) has no next half-size row
  const maxMen = MENS_SHOES_ROWS[MENS_SHOES_ROWS.length - 1];
  assert.equal(getAthleticHalfSizeUp('mens-shoes', maxMen), null);

  // Kids shoes and non-shoe categories return null for athletic adult tip
  assert.equal(getAthleticHalfSizeUp('kids-shoes', KIDS_SHOES_ROWS[0]), null);
  assert.equal(getAthleticHalfSizeUp('mens-tops', MENS_TOPS_ROWS[0]), null);

  // Women US 11 -> US 12 is a full size jump (1.0), so athletic half-size-up returns null
  const w11 = findBySystemValue(WOMENS_SHOES_ROWS, 'us', '11');
  assert.ok(w11 !== null);
  assert.equal(getAthleticHalfSizeUp('womens-shoes', w11), null);
});

test('invalid and out-of-bounds inputs return null cleanly', () => {
  assert.equal(findClosestByCm(MENS_SHOES_ROWS, Number.NaN), null);
  assert.equal(findClosestByCm(MENS_SHOES_ROWS, Number.POSITIVE_INFINITY), null);
  assert.equal(findClosestByCm(MENS_SHOES_ROWS, 5), null);
  assert.equal(findClosestByCm(MENS_SHOES_ROWS, 50), null);
  assert.equal(findClosestByIn(WOMENS_SHOES_ROWS, -2), null);
  assert.equal(findClosestByIn(WOMENS_SHOES_ROWS, 20), null);
  assert.equal(findBySystemValue(MENS_SHOES_ROWS, 'us', '99'), null);
  assert.equal(findBySystemValue(MENS_SHOES_ROWS, 'us', '   '), null);
});

test('getUniqueSystemOptions deduplicates repeated alpha labels and preserves order', () => {
  const jeansAlpha = getUniqueSystemOptions(JEANS_WAIST_ROWS, 'alpha');
  assert.deepEqual(jeansAlpha, ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL']);
});

test('buildSizeCardSummary formats multiline output with optional footer note', () => {
  const summary = buildSizeCardSummary(
    'Size Card — Men shoes',
    [
      { label: 'US', value: '9' },
      { label: 'EU', value: '42.5' },
    ],
    'Suggested: US 9.5',
  );
  assert.equal(
    summary,
    'Size Card — Men shoes\nUS: 9\nEU: 42.5\nSuggested: US 9.5',
  );
});
