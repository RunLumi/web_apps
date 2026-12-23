import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  GRAMS_PER_LB,
  GRAMS_PER_OZ,
  INGREDIENTS,
  MAX_AMOUNT,
  US_CUP_ML,
  buildConversionCsv,
  convertIngredient,
  getIngredient,
  type IngredientId,
  type Unit,
} from '../src/apps/cups-to-grams-converter/convert.ts';

function assertClose(actual: number, expected: number, eps = 1e-9): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

describe('cups-to-grams-converter', () => {
  it('contains 22 standard ingredients with unique IDs and positive weights', () => {
    assert.equal(INGREDIENTS.length, 22);
    const ids = new Set(INGREDIENTS.map((item) => item.id));
    assert.equal(ids.size, 22);
    for (const item of INGREDIENTS) {
      assert.ok(item.gramsPerCup > 0);
      assert.ok(item.uiKey.startsWith('ing_'));
      assert.equal(getIngredient(item.id)?.gramsPerCup, item.gramsPerCup);
    }
  });

  it('matches default 1 cup all-purpose flour and the worked example', () => {
    const oneCupFlour = convertIngredient(1, 'cup', 'ap-flour');
    assert.ok(oneCupFlour);
    assert.equal(oneCupFlour.grams, 120);
    assertClose(oneCupFlour.kg, 0.12);
    assert.equal(oneCupFlour.cups, 1);
    assert.equal(oneCupFlour.tbsp, 16);
    assert.equal(oneCupFlour.tsp, 48);
    assert.equal(oneCupFlour.floz, 8);
    assertClose(oneCupFlour.ml, US_CUP_ML);
    assertClose(oneCupFlour.oz, 120 / GRAMS_PER_OZ);
    assertClose(oneCupFlour.lb, 120 / GRAMS_PER_LB);

    const twoCupsFlour = convertIngredient(2, 'cup', 'ap-flour');
    assert.ok(twoCupsFlour);
    assert.equal(twoCupsFlour.grams, 240);
    assertClose(twoCupsFlour.ml, 473.176);
    assertClose(twoCupsFlour.oz, 240 / GRAMS_PER_OZ);

    const oneCupSugar = convertIngredient(1, 'cup', 'granulated-sugar');
    assert.ok(oneCupSugar);
    assert.equal(oneCupSugar.grams, 200);
    assertClose(oneCupSugar.oz, 200 / GRAMS_PER_OZ);
    assertClose(oneCupSugar.ml, US_CUP_ML);
  });

  it('converts volume units (tbsp, tsp, floz, ml) accurately to grams', () => {
    const butterFromTbsp = convertIngredient(16, 'tbsp', 'butter');
    assert.ok(butterFromTbsp);
    assertClose(butterFromTbsp.cups, 1);
    assertClose(butterFromTbsp.grams, 227);

    const honeyFromTsp = convertIngredient(48, 'tsp', 'honey');
    assert.ok(honeyFromTsp);
    assertClose(honeyFromTsp.cups, 1);
    assertClose(honeyFromTsp.grams, 340);

    const milkFromFloz = convertIngredient(8, 'floz', 'milk');
    assert.ok(milkFromFloz);
    assertClose(milkFromFloz.cups, 1);
    assertClose(milkFromFloz.grams, 244);

    const waterFromMl = convertIngredient(US_CUP_ML, 'ml', 'water');
    assert.ok(waterFromMl);
    assertClose(waterFromMl.cups, 1);
    assertClose(waterFromMl.grams, 237);
  });

  it('converts weight units (g, kg, oz, lb) back to US volume equivalents', () => {
    const flourFromGrams = convertIngredient(120, 'g', 'ap-flour');
    assert.ok(flourFromGrams);
    assert.equal(flourFromGrams.grams, 120);
    assert.equal(flourFromGrams.cups, 1);
    assert.equal(flourFromGrams.tbsp, 16);
    assertClose(flourFromGrams.ml, US_CUP_ML);

    const sugarFromKg = convertIngredient(1, 'kg', 'granulated-sugar');
    assert.ok(sugarFromKg);
    assert.equal(sugarFromKg.grams, 1000);
    assert.equal(sugarFromKg.kg, 1);
    assert.equal(sugarFromKg.cups, 5);

    const butterFromOz = convertIngredient(8, 'oz', 'butter');
    assert.ok(butterFromOz);
    assertClose(butterFromOz.grams, 8 * GRAMS_PER_OZ);
    assertClose(butterFromOz.oz, 8);
    assertClose(butterFromOz.lb, 0.5);

    const brownSugarFromLb = convertIngredient(1, 'lb', 'brown-sugar');
    assert.ok(brownSugarFromLb);
    assertClose(brownSugarFromLb.grams, GRAMS_PER_LB);
    assertClose(brownSugarFromLb.oz, 16);
    assertClose(brownSugarFromLb.cups, GRAMS_PER_LB / 213);
  });

  it('converts every ingredient in the catalog', () => {
    for (const item of INGREDIENTS) {
      const res = convertIngredient(1, 'cup', item.id);
      assert.ok(res);
      assert.equal(res.grams, item.gramsPerCup);
    }
  });

  it('handles boundary amounts and rejects invalid inputs', () => {
    const tiny = convertIngredient(0.001, 'tsp', 'fine-salt');
    assert.ok(tiny);
    assertClose(tiny.grams, (0.001 / 48) * 288);

    const atMax = convertIngredient(MAX_AMOUNT, 'g', 'water');
    assert.ok(atMax);
    assert.equal(atMax.grams, MAX_AMOUNT);
    assert.equal(atMax.kg, 100);

    assert.equal(convertIngredient(0, 'cup', 'ap-flour'), null);
    assert.equal(convertIngredient(-2, 'cup', 'ap-flour'), null);
    assert.equal(convertIngredient(Number.NaN, 'cup', 'ap-flour'), null);
    assert.equal(convertIngredient(Number.POSITIVE_INFINITY, 'cup', 'ap-flour'), null);
    assert.equal(convertIngredient(Number.NEGATIVE_INFINITY, 'cup', 'ap-flour'), null);
    assert.equal(convertIngredient(MAX_AMOUNT + 0.01, 'g', 'ap-flour'), null);
    assert.equal(convertIngredient(1, 'cup', 'unknown' as IngredientId), null);
    assert.equal(convertIngredient(1, 'stone' as Unit, 'ap-flour'), null);
  });

  it('uses the locale field separator and quotes cells that contain it', () => {
    const csv = buildConversionCsv(
      'Mehl; Typ 405',
      [
        { unitLabel: 'Gramm (g)', value: '120' },
        { unitLabel: 'Unzen (oz)', value: '4,23' },
      ],
      ['Einheit', 'Wert'],
      ';',
    );
    assert.equal(
      csv,
      ['"Mehl; Typ 405";', 'Einheit;Wert', 'Gramm (g);120', 'Unzen (oz);4,23'].join('\r\n'),
    );
  });

  it('builds RFC-4180 CSV with proper quoting and CRLF line endings', () => {
    const csv = buildConversionCsv(
      'Sugar, "granulated"',
      [
        { unitLabel: 'Grams (g)', value: '200' },
        { unitLabel: 'Ounces (oz)', value: '7,05' },
      ],
      ['Unit', 'Equivalent'],
    );
    assert.equal(
      csv,
      [
        '"Sugar, ""granulated""",',
        'Unit,Equivalent',
        'Grams (g),200',
        'Ounces (oz),"7,05"',
      ].join('\r\n'),
    );
  });
});
