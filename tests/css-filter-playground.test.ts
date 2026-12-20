import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FILTER_SPECS,
  PRESETS,
  buildCssDeclaration,
  buildFilterValue,
  buildHtmlSnippet,
  buildOutputForTab,
  buildTailwindClasses,
  clampNumber,
  countActiveFilters,
  createNeutralState,
  getDropShadowPadding,
  getFilterStats,
  isValidColorString,
  normalizeHex6,
  parseFilterCss,
  utf8ByteLength,
  type FilterPreset,
  type PresetId,
} from '../src/apps/css-filter-playground/filters.ts';

function findPreset(id: PresetId): FilterPreset {
  const preset = PRESETS.find((item) => item.id === id);
  if (!preset) {
    assert.fail(`Preset not found: ${id}`);
  }
  return preset;
}

test('contains all 10 unique curated presets and all 9 numeric filter specs', () => {
  assert.equal(PRESETS.length, 10);
  const seenIds: Set<string> = new Set();
  for (const preset of PRESETS) {
    assert.equal(seenIds.has(preset.id), false, `Duplicate preset id: ${preset.id}`);
    seenIds.add(preset.id);
    assert.ok(preset.labelKey.length > 0);
  }
  assert.equal(FILTER_SPECS.length, 9);
  assert.equal(findPreset('frosted-glass').mode, 'backdrop-filter');
});

test('matches verified Golden Hour worked example exactly', () => {
  const golden = findPreset('golden-hour');
  const stats = getFilterStats(golden.state, golden.mode, 50);

  assert.equal(stats.activeCount, 5);
  assert.equal(stats.mode, 'filter');
  assert.equal(
    stats.cssValue,
    'brightness(106%) contrast(108%) hue-rotate(-8deg) saturate(132%) sepia(28%)',
  );
  assert.equal(stats.cssBytes, 108);
  assert.equal(stats.splitPercent, 50);

  assert.equal(
    buildCssDeclaration(golden.state, golden.mode),
    [
      '.filtered-element {',
      '  filter: brightness(106%) contrast(108%) hue-rotate(-8deg) saturate(132%) sepia(28%);',
      '}',
    ].join('\n'),
  );
  assert.equal(
    buildTailwindClasses(golden.state, golden.mode),
    'brightness-[1.06] contrast-[1.08] hue-rotate-[-8deg] saturate-[1.32] sepia-[0.28]',
  );
});

test('neutral state produces none outputs across modes', () => {
  const neutral = createNeutralState();
  assert.equal(countActiveFilters(neutral), 0);
  assert.equal(buildFilterValue(neutral), 'none');
  assert.equal(buildTailwindClasses(neutral, 'filter'), 'filter-none');
  assert.equal(buildTailwindClasses(neutral, 'backdrop-filter'), 'backdrop-filter-none');
  assert.match(buildCssDeclaration(neutral, 'filter'), /filter: none;/);
  assert.match(
    buildCssDeclaration(neutral, 'backdrop-filter'),
    /-webkit-backdrop-filter: none;[\s\S]*backdrop-filter: none;/,
  );
});

test('verbose mode includes enabled default functions and omits disabled ones', () => {
  const state = createNeutralState();
  state.blur.enabled = false;
  state.blur.value = 10;
  state.contrast.value = 125;

  assert.equal(buildFilterValue(state, { verbose: false }), 'contrast(125%)');
  const verbose = buildFilterValue(state, { verbose: true });
  assert.equal(verbose.includes('blur('), false);
  assert.equal(verbose.includes('brightness(100%)'), true);
  assert.equal(verbose.includes('contrast(125%)'), true);
  assert.equal(verbose.includes('sepia(0%)'), true);
  assert.equal(countActiveFilters(state), 1);
});

test('handles drop-shadow in CSS, Tailwind, HTML, and backdrop-filter mode', () => {
  const cyberpunk = findPreset('cyberpunk-neon');
  assert.equal(countActiveFilters(cyberpunk.state), 5);
  assert.ok(getDropShadowPadding(cyberpunk.state.dropShadow) > 0);
  assert.match(
    buildFilterValue(cyberpunk.state),
    /drop-shadow\(0px 8px 24px #ec4899\)$/,
  );
  assert.match(
    buildTailwindClasses(cyberpunk.state, 'filter'),
    /drop-shadow-\[0px_8px_24px_#ec4899\]/,
  );
  assert.equal(
    buildTailwindClasses(cyberpunk.state, 'backdrop-filter').includes('drop-shadow'),
    false,
  );

  const html = buildHtmlSnippet(cyberpunk.state, 'filter');
  assert.match(html, /style="filter:.*drop-shadow\(0px 8px 24px #ec4899\);"/);
});

test('backdrop-filter outputs include webkit prefix and frosted card Tailwind classes', () => {
  const frosted = findPreset('frosted-glass');
  const css = buildOutputForTab(frosted.state, frosted.mode, 'css');
  assert.match(css, /-webkit-backdrop-filter: blur\(12px\) brightness\(108%\) contrast\(105%\) saturate\(160%\);/);
  assert.match(css, /backdrop-filter: blur\(12px\) brightness\(108%\) contrast\(105%\) saturate\(160%\);/);

  const tw = buildOutputForTab(frosted.state, frosted.mode, 'tailwind');
  assert.equal(
    tw,
    'backdrop-blur-[12px] backdrop-brightness-[1.08] backdrop-contrast-[1.05] backdrop-saturate-[1.6]',
  );

  const html = buildOutputForTab(frosted.state, frosted.mode, 'html');
  assert.match(html, /class="frosted-card"/);
  assert.match(html, /-webkit-backdrop-filter:/);
});

test('parseFilterCss imports full CSS blocks, declarations, unit conversions, and rgba shadows', () => {
  const blockRes = parseFilterCss(
    '.glass { /* soft */ backdrop-filter: blur(0.5rem) contrast(1.25) hue-rotate(0.25turn) drop-shadow(4px 6px 12px rgba(15, 23, 42, 0.5)); }',
  );
  if (!blockRes.ok) assert.fail(blockRes.error);
  assert.equal(blockRes.value.mode, 'backdrop-filter');
  assert.equal(blockRes.value.parsedCount, 4);
  assert.equal(blockRes.value.state.blur.value, 8);
  assert.equal(blockRes.value.state.contrast.value, 125);
  assert.equal(blockRes.value.state.hueRotate.value, 90);
  assert.equal(blockRes.value.state.dropShadow.enabled, true);
  assert.equal(blockRes.value.state.dropShadow.offsetX, 4);
  assert.equal(blockRes.value.state.dropShadow.offsetY, 6);
  assert.equal(blockRes.value.state.dropShadow.blur, 12);
  assert.equal(blockRes.value.state.dropShadow.color, 'rgba(15, 23, 42, 0.5)');

  const bareRes = parseFilterCss('grayscale(1) sepia(40%) hue-rotate(-45deg)');
  if (!bareRes.ok) assert.fail(bareRes.error);
  assert.equal(bareRes.value.mode, null);
  assert.equal(bareRes.value.parsedCount, 3);
  assert.equal(bareRes.value.state.grayscale.value, 100);
  assert.equal(bareRes.value.state.sepia.value, 40);
  assert.equal(bareRes.value.state.hueRotate.value, -45);

  const noneRes = parseFilterCss('filter: none;');
  if (!noneRes.ok) assert.fail(noneRes.error);
  assert.equal(noneRes.value.mode, 'filter');
  assert.equal(noneRes.value.parsedCount, 0);
  assert.equal(countActiveFilters(noneRes.value.state), 0);
});

test('parseFilterCss rejects invalid, empty, and unsupported inputs cleanly', () => {
  const emptyRes = parseFilterCss('   ');
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) assert.equal(emptyRes.error, 'empty');

  const noFnRes = parseFilterCss('color: red;');
  assert.equal(noFnRes.ok, false);
  if (!noFnRes.ok) assert.equal(noFnRes.error, 'no-functions');

  const unknownRes = parseFilterCss('filter: url(#foo);');
  assert.equal(unknownRes.ok, false);
  if (!unknownRes.ok) assert.equal(unknownRes.error, 'unknown-function');

  const unclosedRes = parseFilterCss('blur(4px');
  assert.equal(unclosedRes.ok, false);
  if (!unclosedRes.ok) assert.equal(unclosedRes.error, 'invalid-value');

  const badArgRes = parseFilterCss('contrast(loud)');
  assert.equal(badArgRes.ok, false);
  if (!badArgRes.ok) assert.equal(badArgRes.error, 'invalid-value');

  const badShadowRes = parseFilterCss('drop-shadow(4px)');
  assert.equal(badShadowRes.ok, false);
  if (!badShadowRes.ok) assert.equal(badShadowRes.error, 'invalid-value');
});

test('color validation, hex normalization, clamping, and UTF-8 byte counts work accurately', () => {
  assert.equal(isValidColorString('#f0a'), true);
  assert.equal(isValidColorString('#0f172a'), true);
  assert.equal(isValidColorString('#0f172a80'), true);
  assert.equal(isValidColorString('rgba(15, 23, 42, 0.5)'), true);
  assert.equal(isValidColorString('transparent'), true);
  assert.equal(isValidColorString('not-a-color-123'), false);
  assert.equal(isValidColorString(''), false);

  assert.equal(normalizeHex6('#f0a'), '#ff00aa');
  assert.equal(normalizeHex6('#0f172a80'), '#0f172a');
  assert.equal(normalizeHex6('rgba(15, 23, 42, 0.5)'), '#0f172a');
  assert.equal(normalizeHex6('invalid', '#123456'), '#123456');

  assert.equal(clampNumber(150, 0, 100), 100);
  assert.equal(clampNumber(-10, 0, 100), 0);
  assert.equal(clampNumber(Number.NaN, 0, 100), 0);

  const statsClamped = getFilterStats(createNeutralState(), 'filter', 140);
  assert.equal(statsClamped.splitPercent, 100);
  assert.equal(statsClamped.cssBytes, utf8ByteLength(buildCssDeclaration(createNeutralState(), 'filter')));
});
