import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  brewDurationMs,
  DEFAULT_SETTINGS,
  parseRecipeHash,
  recipe,
  serializeRecipe,
  stateFromHash,
} from '../src/apps/pour-over-coffee/recipe.ts';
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

test('a water total that is exactly half a gram rounds up despite float error', () => {
  // 8.2 g × 12.5 and 16.9 g × 15 are exact halves, but binary floats store the products just below .5
  assert.deepEqual(recipe(8.2, 12.5), [25, 52, 77, 103]);
  assert.deepEqual(recipe(16.9, 15), [51, 127, 191, 254]);
});

test('every dose and ratio in the form range gives whole-gram targets that rise with each pour', () => {
  // Walks the whole range at the form's own steps: doses 5 to 100 g in 0.1 g steps, ratios 10 to 22 in 0.5 steps.
  for (let tenths = 50; tenths <= 1000; tenths++) {
    for (let halves = 20; halves <= 44; halves++) {
      const dose = tenths / 10;
      const ratio = halves / 2;
      const label = `${dose} g at 1 to ${ratio}`;
      const targets = recipe(dose, ratio);
      assert.ok(targets, label);
      assert.ok(
        targets.every((n) => Number.isInteger(n)),
        `${label}: ${targets}`,
      );
      const [bloom, half, threeQuarters, total] = targets;
      assert.ok(bloom < half && half < threeQuarters && threeQuarters < total, `${label}: ${targets}`);
      // The total is the exact product rounded to a whole gram; the epsilon absorbs binary float noise.
      assert.ok(Math.abs(total - dose * ratio) <= 0.5 + 1e-9, `${label}: total ${total}`);
    }
  }
});

test('the pour table headers are marked as column headers for assistive technology', () => {
  const app = readFileSync(new URL('../src/apps/pour-over-coffee/App.tsx', import.meta.url), 'utf8');
  for (const key of ['time', 'add', 'scale']) {
    assert.match(app, new RegExp(`<th scope="col">\\{ui\\.${key}\\}</th>`));
  }
});

test('half-step ratios print with the locale decimal separator', () => {
  assert.equal(formatNumber('it', 16.5, { maximumFractionDigits: 1 }), '16,5');
  assert.equal(formatNumber('en', 16.5, { maximumFractionDigits: 1 }), '16.5');
  assert.equal(formatNumber('it', 16, { maximumFractionDigits: 1 }), '16');
});

test('the active pour row is announced as the current step, not only highlighted', () => {
  // The highlight class only paints the row; aria-current tells assistive technology which pour is current.
  const app = readFileSync(new URL('../src/apps/pour-over-coffee/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /aria-current=\{!clock\.done && i === index \? 'step' : undefined\}/);
});

test('serializeRecipe and parseRecipeHash round-trip only dose, ratio and timings', () => {
  const hash = serializeRecipe(16.5, 15.5, [0, 30, 75, 120]);
  assert.equal(hash, '16.5,15.5,0,30,75,120');
  assert.deepEqual(parseRecipeHash(hash), {
    grams: 16.5,
    ratio: 15.5,
    starts: [0, 30, 75, 120],
  });
  assert.equal(brewDurationMs([0, 30, 75, 120]), 165000);
  assert.equal(serializeRecipe(4.9, 16, [0, 45, 90, 135]), '');
  assert.equal(serializeRecipe(20, 16, [5, 45, 90, 135]), '');
  assert.equal(serializeRecipe(20, 16, [0, 90, 45, 135]), '');
  assert.equal(serializeRecipe(20, 16, [0, 45, 90, 601]), '');
});

test('stateFromHash rejects malformed, out-of-range, extra-field and oversized fragments', () => {
  assert.deepEqual(stateFromHash(''), { settings: DEFAULT_SETTINGS, invalid: false });
  assert.deepEqual(stateFromHash('15,16,0,45,90,135'), {
    settings: { grams: 15, ratio: 16, starts: [0, 45, 90, 135] },
    invalid: false,
  });
  for (const bad of [
    '#20,16,0,45,90,135',
    '20,16,0,45,90',
    '20,16,0,45,90,135,extra',
    '20,16,0,45,90,135&secret=1',
    '020,16,0,45,90,135',
    '20.05,16,0,45,90,135',
    '20,16.2,0,45,90,135',
    '4.9,16,0,45,90,135',
    '100.1,16,0,45,90,135',
    '20,9.5,0,45,90,135',
    '20,22.5,0,45,90,135',
    '20,16,5,45,90,135',
    '20,16,0,90,45,135',
    '20,16,0,45,45,135',
    '20,16,0,45,90,601',
    '20,16,0,45,90,135' + '0'.repeat(80),
  ]) {
    assert.deepEqual(stateFromHash(bad), { settings: DEFAULT_SETTINGS, invalid: true }, bad);
  }
});
