import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FONT_STACKS,
  GENERIC_CSS_FAMILIES,
  METRIC_ROWS,
  SPECIMENS,
  filterStacksByCategory,
  formatCssRule,
  formatCustomProperty,
  formatOutput,
  formatTailwindV4Theme,
  getFamilyPlatform,
  getStackById,
  isGenericFamily,
  parseCustomFontStack,
} from '../src/apps/font-stack-previewer/stacks.ts';

const genericSet = new Set(GENERIC_CSS_FAMILIES);

test('contains all 12 curated stacks with unique IDs and category counts', () => {
  assert.equal(FONT_STACKS.length, 12);
  const ids = new Set(FONT_STACKS.map((s) => s.id));
  assert.equal(ids.size, 12);

  assert.equal(filterStacksByCategory('sans').length, 5);
  assert.equal(filterStacksByCategory('serif').length, 4);
  assert.equal(filterStacksByCategory('mono').length, 2);
  assert.equal(filterStacksByCategory('display').length, 1);
  assert.equal(filterStacksByCategory('all').length, 12);
});

test('every curated stack ends with a generic CSS family and has safe parseable CSS', () => {
  for (const stack of FONT_STACKS) {
    const last = stack.families[stack.families.length - 1];
    assert.ok(
      genericSet.has(last.toLowerCase()),
      `Stack "${stack.id}" must end with a generic CSS family, got "${last}"`,
    );
    assert.equal(isGenericFamily(last), true);
    const parsed = parseCustomFontStack(stack.cssValue);
    assert.equal(parsed.ok, true, `Stack "${stack.id}" failed validation`);
    if (parsed.ok) {
      assert.equal(parsed.value.hasGenericFallback, true);
      assert.equal(parsed.value.families.length, stack.families.length);
    }
  }
});

test('includes required curated stack names', () => {
  const expectedNames = [
    'System UI',
    'Neo-Grotesque',
    'Geometric Humanist',
    'Humanist',
    'Rounded Sans',
    'Transitional',
    'Old Style',
    'Didone / Editorial',
    'Slab Serif',
    'Monospace Code',
    'Monospace Slab',
    'Handwritten',
  ];
  const actualNames = FONT_STACKS.map((s) => s.name);
  assert.deepEqual(actualNames, expectedNames);
});

test('contains all 5 specimens including Vietnamese diacritics and metrics', () => {
  const ids = SPECIMENS.map((s) => s.id);
  assert.deepEqual(ids, ['en-pangram', 'vi-diacritics', 'code', 'metrics', 'paragraph']);

  const vi = SPECIMENS.find((s) => s.id === 'vi-diacritics');
  assert.ok(vi);
  assert.ok(vi.text.includes('Tiếng Việt đầy đủ dấu câu'));
  assert.ok(vi.text.includes('Đ đ'));

  const code = SPECIMENS.find((s) => s.id === 'code');
  assert.ok(code?.isCode);

  const metrics = SPECIMENS.find((s) => s.id === 'metrics');
  assert.ok(metrics?.isMetrics);
  assert.equal(METRIC_ROWS.length, 4);
});

test('parseCustomFontStack parses valid custom stacks and matches worked example', () => {
  const result = parseCustomFontStack('"Plus Jakarta Sans", Arial, sans-serif');
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.value.families, ['Plus Jakarta Sans', 'Arial', 'sans-serif']);
    assert.equal(result.value.cssValue, "'Plus Jakarta Sans', Arial, sans-serif");
    assert.equal(result.value.hasGenericFallback, true);
    assert.equal(result.value.genericFallback, 'sans-serif');
  }
});

test('parseCustomFontStack detects missing generic fallback cleanly', () => {
  const result = parseCustomFontStack('Inter, Arial');
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.hasGenericFallback, false);
    assert.equal(result.value.genericFallback, null);
  }
});

test('parseCustomFontStack rejects CSS injection attempts and invalid inputs', () => {
  const unsafeInputs = [
    'Inter; background: red',
    'Inter } body { display: none',
    'Inter\ncolor: red',
    'Inter\r\nfont-size: 999px',
    'url(https://evil.example/font.woff2), sans-serif',
    'Inter /* comment */, sans-serif',
    '@import, sans-serif',
    'Inter:bold, sans-serif',
    '<script>alert(1)</script>',
    'Inter\\, sans-serif',
  ];
  for (const input of unsafeInputs) {
    const res = parseCustomFontStack(input);
    assert.equal(res.ok, false, `Expected "${input}" to be rejected`);
    if (!res.ok) assert.equal(res.error, 'unsafe_chars');
  }

  assert.deepEqual(parseCustomFontStack('   '), { ok: false, error: 'empty' });
  assert.deepEqual(parseCustomFontStack("'Inter, sans-serif"), { ok: false, error: 'unbalanced_quotes' });
  assert.deepEqual(parseCustomFontStack('Inter, , sans-serif'), { ok: false, error: 'empty_family' });
  assert.deepEqual(parseCustomFontStack('Inter, sans-serif,'), { ok: false, error: 'empty_family' });
  assert.deepEqual(parseCustomFontStack('a'.repeat(501)), { ok: false, error: 'too_long' });

  const tooMany = Array.from({ length: 21 }, (_, i) => `Font${i}`).join(', ');
  assert.deepEqual(parseCustomFontStack(tooMany), { ok: false, error: 'too_many_families' });
});

test('formatters match worked example for Neo-Grotesque', () => {
  const neo = getStackById('neo-grotesque');
  assert.ok(neo);
  assert.equal(neo.families.length, 7);

  const expectedCssValue =
    "Inter, Roboto, 'Helvetica Neue', 'Arial Nova', 'Nimbus Sans', Arial, sans-serif";
  assert.equal(neo.cssValue, expectedCssValue);

  assert.equal(formatCssRule(neo.cssValue), `font-family: ${expectedCssValue};`);
  assert.equal(
    formatTailwindV4Theme(neo.cssValue, neo.tailwindToken),
    `@theme {\n  --font-sans: ${expectedCssValue};\n}`,
  );
  assert.equal(
    formatCustomProperty(neo.cssValue),
    `:root {\n  --font-stack: ${expectedCssValue};\n}`,
  );
  assert.equal(formatOutput(neo.cssValue, 'css'), formatCssRule(neo.cssValue));
  assert.equal(
    formatOutput(neo.cssValue, 'tailwind', 'font-mono'),
    `@theme {\n  --font-mono: ${expectedCssValue};\n}`,
  );
  assert.equal(formatOutput(neo.cssValue, 'custom-prop'), formatCustomProperty(neo.cssValue));
});

test('platform helper classifies generic and OS fonts', () => {
  assert.equal(getFamilyPlatform('sans-serif'), 'generic');
  assert.equal(getFamilyPlatform('ui-monospace'), 'generic');
  assert.equal(getFamilyPlatform('Helvetica Neue'), 'apple');
  assert.equal(getFamilyPlatform('Consolas'), 'windows');
  assert.equal(getFamilyPlatform('Ubuntu'), 'linux');
  assert.equal(getFamilyPlatform('Roboto'), 'android');
});

test('parseCustomFontStack accepts -apple-system and exports it unquoted', () => {
  const result = parseCustomFontStack("-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif");
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.cssValue, "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif");
  }
  assert.equal(getFamilyPlatform('-apple-system'), 'apple');
  assert.deepEqual(parseCustomFontStack('-other, serif'), { ok: false, error: 'invalid_family' });
});

test('a quoted generic name stays a quoted family and is not a generic fallback', () => {
  const quoted = parseCustomFontStack('Inter, "sans-serif"');
  assert.ok(quoted.ok);
  assert.equal(quoted.value.cssValue, "Inter, 'sans-serif'");
  assert.equal(quoted.value.hasGenericFallback, false);
  assert.equal(quoted.value.genericFallback, null);
  assert.equal(getFamilyPlatform(quoted.value.families[1]), 'cross');

  const bare = parseCustomFontStack("'serif', Sans-Serif");
  assert.ok(bare.ok);
  assert.equal(bare.value.cssValue, "'serif', sans-serif");
  assert.equal(bare.value.genericFallback, 'sans-serif');
});

test('CSS-wide keywords are quoted so the exported declaration stays valid', () => {
  for (const word of ['inherit', 'Initial', 'unset', 'revert', 'revert-layer', 'default']) {
    const result = parseCustomFontStack(`${word}, serif`);
    assert.ok(result.ok, word);
    assert.equal(result.value.cssValue, `'${word}', serif`);
  }
  const lone = parseCustomFontStack('Inherit');
  assert.ok(lone.ok);
  assert.equal(lone.value.cssValue, 'inherit');
  const loneDefault = parseCustomFontStack('default');
  assert.ok(loneDefault.ok);
  assert.equal(loneDefault.value.cssValue, "'default'");
  const near = parseCustomFontStack('Inherited, serif');
  assert.ok(near.ok);
  assert.equal(near.value.cssValue, 'Inherited, serif');
});

test('a quoted name with text beside it is reported as a missing comma', () => {
  for (const input of [
    "'Segoe UI' Arial, sans-serif",
    'Inter"Arial", serif',
    "Arial 'Segoe UI'",
    "'Segoe UI' 'Arial', serif",
  ]) {
    assert.deepEqual(parseCustomFontStack(input), { ok: false, error: 'missing_comma' }, input);
  }
  const spaced = parseCustomFontStack("  'Segoe UI'  , Segoe UI Emoji , serif");
  assert.ok(spaced.ok);
  assert.equal(spaced.value.cssValue, "'Segoe UI', 'Segoe UI Emoji', serif");
});

test('family names with combining marks are accepted and quoted', () => {
  for (const name of [
    '\u0e2a\u0e32\u0e23\u0e1a\u0e31\u0e0d',
    '\u092e\u0902\u0917\u0932',
    'Tie\u0302\u0301ng',
  ]) {
    const result = parseCustomFontStack(`${name}, serif`);
    assert.ok(result.ok, name);
    assert.equal(result.value.cssValue, `'${name}', serif`);
  }
  assert.deepEqual(parseCustomFontStack('\u0301Inter, serif'), { ok: false, error: 'invalid_family' });
});
