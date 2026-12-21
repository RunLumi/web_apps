import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recipe } from '../src/apps/pour-over-coffee/recipe.ts';
import { formatNumber } from '../src/lib/i18n/format.ts';

test('recipe accepts the dose and ratio limits and rejects one step beyond', () => {
  assert.deepEqual(recipe(5, 10), [15, 25, 38, 50]);
  assert.deepEqual(recipe(100, 22), [300, 1100, 1650, 2200]);
  assert.equal(recipe(4.9, 16), null);
  assert.equal(recipe(100.1, 16), null);
  assert.equal(recipe(20, 9.9), null);
  assert.equal(recipe(20, 22.1), null);
});

test('empty and non-numeric dose inputs return no recipe', () => {
  assert.equal(recipe(Number(''), 16), null);
  assert.equal(recipe(Number.NaN, 16), null);
});

test('the worked example in en.json matches the recipe output', () => {
  // 20 g at 1 to 16: bloom 3 x 20 = 60 g, half of 320 g = 160 g, 75 % = 240 g, total 320 g.
  assert.deepEqual(recipe(20, 16), [60, 160, 240, 320]);
});

test('half-step ratios print with the locale decimal separator', () => {
  assert.equal(formatNumber('it', 16.5, { maximumFractionDigits: 1 }), '16,5');
  assert.equal(formatNumber('en', 16.5, { maximumFractionDigits: 1 }), '16.5');
  assert.equal(formatNumber('it', 16, { maximumFractionDigits: 1 }), '16');
});
