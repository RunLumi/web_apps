import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_ORIGINAL_SERVINGS,
  DEFAULT_RECIPE,
  DEFAULT_TARGET_SERVINGS,
  formatQuantity,
  isValidServings,
  lookupIngredientDensity,
  parseIngredientLine,
  scaleRecipe,
  volumeToGrams,
} from '../src/apps/recipe-scaler/recipe.ts';

describe('recipe-scaler parsing', () => {
  it('parses whole, decimal, fraction, mixed, Unicode, and range quantities', () => {
    const whole = parseIngredientLine('2 eggs');
    assert.equal(whole.kind, 'ingredient');
    assert.equal(whole.qtyMin, 2);
    assert.equal(whole.unit, 'none');
    assert.equal(whole.ingredient, 'eggs');

    const decimal = parseIngredientLine('1.5 cups flour');
    assert.equal(decimal.kind, 'ingredient');
    assert.equal(decimal.qtyMin, 1.5);
    assert.equal(decimal.unit, 'cup');
    assert.equal(decimal.ingredient, 'flour');

    const frac = parseIngredientLine('3/4 tsp salt');
    assert.equal(frac.kind, 'ingredient');
    assert.equal(frac.qtyMin, 0.75);
    assert.equal(frac.unit, 'tsp');
    assert.equal(frac.ingredient, 'salt');

    const mixed = parseIngredientLine('1 1/2 cups milk');
    assert.equal(mixed.kind, 'ingredient');
    assert.equal(mixed.qtyMin, 1.5);
    assert.equal(mixed.unit, 'cup');
    assert.equal(mixed.ingredient, 'milk');

    const unicode = parseIngredientLine('½ tsp vanilla extract');
    assert.equal(unicode.kind, 'ingredient');
    assert.equal(unicode.qtyMin, 0.5);
    assert.equal(unicode.unit, 'tsp');

    const unicodeMixed = parseIngredientLine('1¾ cups brown sugar');
    assert.equal(unicodeMixed.kind, 'ingredient');
    assert.equal(unicodeMixed.qtyMin, 1.75);
    assert.equal(unicodeMixed.unit, 'cup');
    assert.equal(unicodeMixed.density?.id, 'brown-sugar');

    const range = parseIngredientLine('2-3 cloves garlic');
    assert.equal(range.kind, 'ingredient');
    assert.equal(range.qtyMin, 2);
    assert.equal(range.qtyMax, 3);
    assert.equal(range.isRange, true);
    assert.equal(range.unit, 'clove');
    assert.equal(range.ingredient, 'garlic');

    const rangeWord = parseIngredientLine('1/2 to 1 cup water');
    assert.equal(rangeWord.kind, 'ingredient');
    assert.equal(rangeWord.qtyMin, 0.5);
    assert.equal(rangeWord.qtyMax, 1);
    assert.equal(rangeWord.isRange, true);
    assert.equal(rangeWord.unit, 'cup');
  });

  it('supports all required Unicode fraction characters', () => {
    const cases: [string, number][] = [
      ['½ cup water', 1 / 2],
      ['⅓ cup water', 1 / 3],
      ['⅔ cup water', 2 / 3],
      ['¼ cup water', 1 / 4],
      ['¾ cup water', 3 / 4],
      ['⅛ tsp salt', 1 / 8],
      ['⅜ cup oats', 3 / 8],
      ['⅝ cup sugar', 5 / 8],
      ['⅞ cup rice', 7 / 8],
    ];
    for (const [line, expected] of cases) {
      const parsed = parseIngredientLine(line);
      assert.equal(parsed.kind, 'ingredient', line);
      assert.ok(Math.abs(parsed.qtyMin - expected) < 1e-9, line);
    }
  });

  it('parses attached metric units and optional bullet markers', () => {
    const attached = parseIngredientLine('200g sugar');
    assert.equal(attached.kind, 'ingredient');
    assert.equal(attached.qtyMin, 200);
    assert.equal(attached.unit, 'g');
    assert.equal(attached.ingredient, 'sugar');

    const bullet = parseIngredientLine('- 250ml milk');
    assert.equal(bullet.kind, 'ingredient');
    assert.equal(bullet.prefix, '- ');
    assert.equal(bullet.qtyMin, 250);
    assert.equal(bullet.unit, 'ml');
    assert.equal(bullet.ingredient, 'milk');
  });

  it('preserves section headers, blank lines, and unquantified notes', () => {
    const colonHeader = parseIngredientLine('Frosting:');
    assert.equal(colonHeader.kind, 'header');
    assert.equal(colonHeader.raw, 'Frosting:');

    const hashHeader = parseIngredientLine('# Sauce');
    assert.equal(hashHeader.kind, 'header');
    assert.equal(hashHeader.raw, '# Sauce');

    const blank = parseIngredientLine('   ');
    assert.equal(blank.kind, 'blank');

    const note = parseIngredientLine('Salt and pepper to taste');
    assert.equal(note.kind, 'text');
    assert.equal(note.raw, 'Salt and pepper to taste');
  });
});

describe('recipe-scaler fraction snapping and formatting', () => {
  it('snaps decimals to clean kitchen fractions in ASCII, Unicode, and decimal modes', () => {
    assert.equal(formatQuantity(0.75, 'ascii'), '3/4');
    assert.equal(formatQuantity(0.75, 'unicode'), '¾');
    assert.equal(formatQuantity(0.75, 'decimal'), '0.75');

    assert.equal(formatQuantity(0.333, 'ascii'), '1/3');
    assert.equal(formatQuantity(0.333, 'unicode'), '⅓');
    assert.equal(formatQuantity(0.333, 'decimal'), '0.33');

    assert.equal(formatQuantity(0.5, 'unicode'), '½');
    assert.equal(formatQuantity(2.25, 'ascii'), '2 1/4');
    assert.equal(formatQuantity(2.25, 'unicode'), '2¼');
    assert.equal(formatQuantity(1.875, 'ascii'), '1 7/8');
    assert.equal(formatQuantity(1.875, 'unicode'), '1⅞');
    assert.equal(formatQuantity(0.666, 'ascii'), '2/3');
    assert.equal(formatQuantity(2, 'ascii'), '2');
  });

  it('does not round tiny positive quantities to 0 or 1/8', () => {
    const tiny = formatQuantity(0.025, 'ascii');
    assert.equal(tiny, '0.025');
  });
});

describe('recipe-scaler volume to grams conversion', () => {
  it('uses standard cup weights and tbsp/tsp ratios accurately', () => {
    assert.equal(volumeToGrams(2.25, 'cup', 120), 270);
    assert.equal(volumeToGrams(1, 'tbsp', 160), 10);
    assert.equal(volumeToGrams(1, 'tsp', 240), 5);
    assert.equal(volumeToGrams(1, 'g', 120), null);
  });

  it('matches all standard baking densities and avoids false positives', () => {
    assert.equal(lookupIngredientDensity('all-purpose flour')?.gramsPerCup, 120);
    assert.equal(lookupIngredientDensity('granulated sugar')?.gramsPerCup, 200);
    assert.equal(lookupIngredientDensity('packed brown sugar')?.gramsPerCup, 213);
    assert.equal(lookupIngredientDensity('melted butter')?.gramsPerCup, 227);
    assert.equal(lookupIngredientDensity('whole milk')?.gramsPerCup, 240);
    assert.equal(lookupIngredientDensity('warm water')?.gramsPerCup, 240);
    assert.equal(lookupIngredientDensity('honey')?.gramsPerCup, 340);
    assert.equal(lookupIngredientDensity('cocoa powder')?.gramsPerCup, 85);
    assert.equal(lookupIngredientDensity('rolled oats')?.gramsPerCup, 90);
    assert.equal(lookupIngredientDensity('white rice')?.gramsPerCup, 185);
    assert.equal(lookupIngredientDensity('extra virgin olive oil')?.gramsPerCup, 216);

    assert.equal(lookupIngredientDensity('peanut butter'), null);
    assert.equal(lookupIngredientDensity('cocoa butter'), null);
    assert.equal(lookupIngredientDensity('kosher salt'), null);
  });
});

describe('recipe-scaler scaling & guards', () => {
  it('matches the worked example (4 → 6 servings = 1.5×)', () => {
    const result = scaleRecipe(DEFAULT_RECIPE, DEFAULT_ORIGINAL_SERVINGS, DEFAULT_TARGET_SERVINGS, {
      format: 'ascii',
      showApproxGrams: true,
    });
    assert.ok(result !== null);
    assert.equal(result.factor, 1.5);
    assert.equal(result.ingredientCount, 6);

    const lines = result.outputText.split('\n');
    assert.equal(lines[0], '2 1/4 cups all-purpose flour (~270 g)');
    assert.equal(lines[1], '3 tbsp sugar (~38 g)');
    assert.equal(lines[2], '3/4 tsp salt');
    assert.equal(lines[3], '1 7/8 cups milk (~450 g)');
    assert.equal(lines[4], '4 1/2 tbsp melted butter (~64 g)');
    assert.equal(lines[5], '1 1/2 large egg');

    const flour = result.lines[0];
    assert.equal(flour.kind, 'ingredient');
    assert.equal(flour.approxGramsText, '~270 g');
  });

  it('omits gram annotations when showApproxGrams is false and preserves headers', () => {
    const input = ['# Batter', '1 cup flour', 'Frosting:', '2-3 cloves garlic'].join('\n');
    const result = scaleRecipe(input, 2, 4, {
      format: 'ascii',
      showApproxGrams: false,
    });
    assert.ok(result !== null);
    assert.equal(result.factor, 2);
    assert.equal(result.ingredientCount, 2);
    assert.equal(
      result.outputText,
      ['# Batter', '2 cups flour', 'Frosting:', '4-6 cloves garlic'].join('\n'),
    );
  });

  it('handles halving and unit singularization', () => {
    const result = scaleRecipe('2 cups flour', 4, 2, {
      format: 'ascii',
      showApproxGrams: true,
    });
    assert.ok(result !== null);
    assert.equal(result.outputText, '1 cup flour (~120 g)');
  });

  it('rejects invalid serving values', () => {
    assert.equal(isValidServings(0), false);
    assert.equal(isValidServings(-2), false);
    assert.equal(isValidServings(Number.NaN), false);
    assert.equal(isValidServings(Number.POSITIVE_INFINITY), false);
    assert.equal(isValidServings(1001), false);
    assert.equal(isValidServings(0.05), false);

    assert.equal(scaleRecipe(DEFAULT_RECIPE, 0, 6), null);
    assert.equal(scaleRecipe(DEFAULT_RECIPE, 4, -1), null);
    assert.equal(scaleRecipe(DEFAULT_RECIPE, Number.NaN, 4), null);
    assert.equal(scaleRecipe(DEFAULT_RECIPE, 4, 5000), null);
  });
});

describe('recipe-scaler hyphenated mixed numbers and leading-zero commas', () => {
  const quantity = (line: string) => {
    const parsed = parseIngredientLine(line);
    assert.equal(parsed.kind, 'ingredient', line);
    return [parsed.qtyMin, parsed.qtyMax, parsed.isRange];
  };

  it('reads "1-1/2" as one and a half, not as a range', () => {
    assert.deepEqual(quantity('1-1/2 cups flour'), [1.5, 1.5, false]);
    assert.deepEqual(quantity('2-3/4 tsp salt'), [2.75, 2.75, false]);
    assert.equal(scaleRecipe('1-1/2 cups flour', 4, 6)?.outputText, '2 1/4 cups flour (~270 g)');
    assert.deepEqual(quantity('1-1/2-2 cups milk'), [1.5, 2, true]);
  });

  it('keeps real ranges as ranges', () => {
    assert.deepEqual(quantity('2-3 cloves garlic'), [2, 3, true]);
    assert.deepEqual(quantity('1/4-1/2 tsp salt'), [0.25, 0.5, true]);
    assert.deepEqual(quantity('1 - 1/2 cups milk'), [0.5, 1, true]);
  });

  it('reads "0,125" as a decimal comma and "1,000" as one thousand', () => {
    assert.deepEqual(quantity('0,125 tsp salt'), [0.125, 0.125, false]);
    assert.deepEqual(quantity('1,000 g flour'), [1000, 1000, false]);
    assert.deepEqual(quantity('1,5 l water'), [1.5, 1.5, false]);
  });
});

describe('recipe-scaler unit agreement and rice look-alikes', () => {
  const scaled = (line: string, from: number, to: number) =>
    scaleRecipe(line, from, to, { showApproxGrams: false })?.outputText;

  it('makes spelled-out units agree with the scaled amount', () => {
    assert.equal(scaled('1 tablespoon oil', 2, 4), '2 tablespoons oil');
    assert.equal(scaled('2 teaspoons salt', 4, 2), '1 teaspoon salt');
    assert.equal(scaled('1 pound beef', 2, 6), '3 pounds beef');
    assert.equal(scaled('1 tbsp oil', 2, 4), '2 tbsp oil');
  });

  it('uses the singular when the displayed amount snaps to 1', () => {
    assert.equal(scaled('0.35 cup milk', 1, 3), '1 cup milk');
    assert.equal(scaled('1/2-1 cups milk', 2, 2), '1/2-1 cup milk');
  });

  it('gives no rice weight to rice vinegar, wine or syrup', () => {
    for (const name of ['rice vinegar', 'rice wine', 'brown rice syrup']) {
      assert.equal(lookupIngredientDensity(name), null, name);
    }
    assert.equal(lookupIngredientDensity('jasmine rice')?.gramsPerCup, 185);
  });
});
