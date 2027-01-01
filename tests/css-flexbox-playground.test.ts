import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_CONTAINER,
  MAX_ITEMS,
  PRESETS,
  clonePreset,
  computeEqualColumnWidth,
  createDefaultItem,
  formatFlexBasis,
  generateCss,
  generateHtml,
  generateTailwind,
  getAxisInfo,
  itemHasOverrides,
  matchPreset,
  nextItemId,
  parseFlexBasis,
  toHtmlDocument,
  validateContainer,
  validateItem,
  validateItems,
  type FlexContainer,
  type FlexItem,
} from '../src/apps/css-flexbox-playground/flexbox.ts';

describe('css-flexbox-playground pure logic', () => {
  it('validates and matches all 7 built-in presets', () => {
    assert.equal(PRESETS.length, 7);
    const expectedIds = [
      'equal-width-columns',
      'centered-modal',
      'navbar',
      'responsive-card-row',
      'split-hero',
      'sticky-footer-column',
      'tag-cloud-wrap',
    ];
    for (const id of expectedIds) {
      assert.ok(
        PRESETS.some((p) => p.id === id),
        `missing preset ${id}`,
      );
    }

    for (const preset of PRESETS) {
      const cRes = validateContainer(preset.container);
      if (!cRes.ok) assert.fail(`${preset.id} container: ${cRes.error}`);
      const iRes = validateItems(preset.items);
      if (!iRes.ok) assert.fail(`${preset.id} items: ${iRes.error}`);
      assert.equal(matchPreset(preset.container, preset.items), preset.id);
      const cloned = clonePreset(preset);
      assert.notEqual(cloned.container, preset.container);
      assert.notEqual(cloned.items, preset.items);
      assert.equal(matchPreset(cloned.container, cloned.items), preset.id);
    }
  });

  it('verifies worked example Equal-Width Columns math, clean CSS, and Tailwind output', () => {
    const preset = PRESETS.find((p) => p.id === 'equal-width-columns');
    assert.ok(preset, 'equal-width-columns preset must exist');

    const colWidth = computeEqualColumnWidth(640, preset.container.padding, preset.container.columnGap, preset.items.length);
    assert.equal(colWidth, 192);

    const cssRes = generateCss(preset.container, preset.items, false);
    if (!cssRes.ok) assert.fail(cssRes.error);
    assert.equal(
      cssRes.value,
      [
        '.flex-container {',
        '  display: flex;',
        '  gap: 16px;',
        '  min-height: 240px;',
        '  padding: 16px;',
        '  box-sizing: border-box;',
        '}',
        '',
        '.flex-item {',
        '  box-sizing: border-box;',
        '}',
        '',
        '.flex-item:nth-child(1) {',
        '  flex: 1 1 0px;',
        '}',
        '',
        '.flex-item:nth-child(2) {',
        '  flex: 1 1 0px;',
        '}',
        '',
        '.flex-item:nth-child(3) {',
        '  flex: 1 1 0px;',
        '}',
      ].join('\n'),
    );

    const twRes = generateTailwind(preset.container, preset.items, false);
    if (!twRes.ok) assert.fail(twRes.error);
    assert.equal(
      twRes.value,
      [
        '<div class="flex gap-4 min-h-[240px] p-4 box-border">',
        '  <div class="grow basis-[0px] box-border">Col 1</div>',
        '  <div class="grow basis-[0px] box-border">Col 2</div>',
        '  <div class="grow basis-[0px] box-border">Col 3</div>',
        '</div>',
      ].join('\n'),
    );
  });

  it('handles clean vs verbose CSS emission and gap shorthands', () => {
    const container: FlexContainer = {
      ...DEFAULT_CONTAINER,
      direction: 'row',
      wrap: 'nowrap',
      justifyContent: 'flex-start',
      alignItems: 'stretch',
      alignContent: 'center',
      rowGap: 12,
      columnGap: 24,
      height: 200,
      padding: 0,
    };
    const items: FlexItem[] = [createDefaultItem(1)];

    const cleanRes = generateCss(container, items, false);
    if (!cleanRes.ok) assert.fail(cleanRes.error);
    assert.ok(!cleanRes.value.includes('flex-direction:'));
    assert.ok(!cleanRes.value.includes('flex-wrap:'));
    assert.ok(!cleanRes.value.includes('justify-content:'));
    assert.ok(!cleanRes.value.includes('align-items:'));
    assert.ok(!cleanRes.value.includes('align-content:')); // nowrap
    assert.ok(!cleanRes.value.includes('padding:'));
    assert.ok(!cleanRes.value.includes(':nth-child(1)')); // no overrides
    assert.ok(cleanRes.value.includes('gap: 12px 24px;'));

    const verboseRes = generateCss(container, items, true);
    if (!verboseRes.ok) assert.fail(verboseRes.error);
    assert.ok(verboseRes.value.includes('flex-direction: row;'));
    assert.ok(verboseRes.value.includes('flex-wrap: nowrap;'));
    assert.ok(verboseRes.value.includes('justify-content: flex-start;'));
    assert.ok(verboseRes.value.includes('align-items: stretch;'));
    assert.ok(verboseRes.value.includes('align-content: center;'));
    assert.ok(verboseRes.value.includes('row-gap: 12px;'));
    assert.ok(verboseRes.value.includes('column-gap: 24px;'));
    assert.ok(verboseRes.value.includes('padding: 0px;'));
    assert.ok(verboseRes.value.includes('.flex-item:nth-child(1)'));
    assert.ok(verboseRes.value.includes('flex-shrink: 1;'));

    // Single-axis gaps
    const rowOnlyRes = generateCss({ ...container, rowGap: 10, columnGap: 0 }, items, false);
    if (!rowOnlyRes.ok) assert.fail(rowOnlyRes.error);
    assert.ok(rowOnlyRes.value.includes('row-gap: 10px;'));
    assert.ok(!rowOnlyRes.value.includes('column-gap:'));

    const colOnlyRes = generateCss({ ...container, rowGap: 0, columnGap: 14 }, items, false);
    if (!colOnlyRes.ok) assert.fail(colOnlyRes.error);
    assert.ok(colOnlyRes.value.includes('column-gap: 14px;'));
    assert.ok(!colOnlyRes.value.includes('row-gap:'));
  });

  it('escapes HTML entities safely and supports fallback labels', () => {
    const items: FlexItem[] = [
      createDefaultItem(1, { label: '<script>"alert"&\'x\'' }),
      createDefaultItem(2, { label: '   ' }),
    ];
    const htmlRes = generateHtml(items, 'Box');
    if (!htmlRes.ok) assert.fail(htmlRes.error);
    assert.equal(
      htmlRes.value,
      [
        '<div class="flex-container">',
        '  <div class="flex-item">&lt;script&gt;&quot;alert&quot;&amp;&#39;x&#39;</div>',
        '  <div class="flex-item">Box 2</div>',
        '</div>',
      ].join('\n'),
    );
  });

  it('generates Tailwind utility classes with negative order, shrink-0, and arbitrary values', () => {
    const container: FlexContainer = {
      direction: 'column-reverse',
      wrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      alignContent: 'space-around',
      rowGap: 10,
      columnGap: 16,
      height: 300,
      padding: 18,
    };
    const items: FlexItem[] = [
      createDefaultItem(1, {
        label: 'Hero',
        order: -2,
        flexGrow: 2,
        flexShrink: 0,
        flexBasis: '50%',
        alignSelf: 'flex-end',
        minWidth: 140,
      }),
    ];

    const cleanTw = generateTailwind(container, items, false);
    if (!cleanTw.ok) assert.fail(cleanTw.error);
    assert.equal(
      cleanTw.value,
      [
        '<div class="flex flex-col-reverse flex-wrap justify-between items-center content-around gap-y-2.5 gap-x-4 min-h-[300px] p-[18px] box-border">',
        '  <div class="order-[-2] grow-[2] shrink-0 basis-[50%] self-end min-w-[140px] box-border">Hero</div>',
        '</div>',
      ].join('\n'),
    );

    const verboseTw = generateTailwind(DEFAULT_CONTAINER, [createDefaultItem(1)], true);
    if (!verboseTw.ok) assert.fail(verboseTw.error);
    assert.ok(verboseTw.value.includes('flex-row'));
    assert.ok(verboseTw.value.includes('grow-0'));
    assert.ok(verboseTw.value.includes('shrink'));
    assert.ok(verboseTw.value.includes('basis-auto'));
    assert.ok(verboseTw.value.includes('self-auto'));
  });

  it('computes main-axis and cross-axis orientation for all directions and wrap modes', () => {
    assert.deepEqual(getAxisInfo('row', 'nowrap'), {
      mainAxis: 'horizontal',
      crossAxis: 'vertical',
      mainStart: 'left',
      crossStart: 'top',
      isMainReversed: false,
      isCrossReversed: false,
    });
    assert.deepEqual(getAxisInfo('row-reverse', 'wrap-reverse'), {
      mainAxis: 'horizontal',
      crossAxis: 'vertical',
      mainStart: 'right',
      crossStart: 'bottom',
      isMainReversed: true,
      isCrossReversed: true,
    });
    assert.deepEqual(getAxisInfo('column', 'wrap'), {
      mainAxis: 'vertical',
      crossAxis: 'horizontal',
      mainStart: 'top',
      crossStart: 'left',
      isMainReversed: false,
      isCrossReversed: false,
    });
    assert.deepEqual(getAxisInfo('column-reverse', 'wrap-reverse'), {
      mainAxis: 'vertical',
      crossAxis: 'horizontal',
      mainStart: 'bottom',
      crossStart: 'right',
      isMainReversed: true,
      isCrossReversed: true,
    });
  });

  it('parses and formats flex-basis values with boundary clamping', () => {
    const autoRes = parseFlexBasis('auto');
    if (!autoRes.ok) assert.fail(autoRes.error);
    assert.deepEqual(autoRes.value, { mode: 'auto', value: 0 });

    const pxRes = parseFlexBasis('160px');
    if (!pxRes.ok) assert.fail(pxRes.error);
    assert.deepEqual(pxRes.value, { mode: 'px', value: 160 });

    const pctRes = parseFlexBasis('33.5%');
    if (!pctRes.ok) assert.fail(pctRes.error);
    assert.deepEqual(pctRes.value, { mode: 'percent', value: 33.5 });

    assert.equal(formatFlexBasis('auto', 99), 'auto');
    assert.equal(formatFlexBasis('px', 900), '600px');
    assert.equal(formatFlexBasis('px', -10), '0px');
    assert.equal(formatFlexBasis('percent', 150), '100%');

    const badBasis1 = parseFlexBasis('12rem');
    assert.equal(badBasis1.ok, false);
    if (!badBasis1.ok) assert.equal(badBasis1.error, 'INVALID_FLEX_BASIS');

    const badBasis2 = parseFlexBasis('700px');
    assert.equal(badBasis2.ok, false);
    if (!badBasis2.ok) assert.equal(badBasis2.error, 'INVALID_FLEX_BASIS');

    const badBasis3 = parseFlexBasis('120%');
    assert.equal(badBasis3.ok, false);
    if (!badBasis3.ok) assert.equal(badBasis3.error, 'INVALID_FLEX_BASIS');
  });

  it('rejects out-of-range container and item values', () => {
    const badGap = validateContainer({ ...DEFAULT_CONTAINER, rowGap: 90 });
    assert.equal(badGap.ok, false);
    if (!badGap.ok) assert.equal(badGap.error, 'GAP_OUT_OF_RANGE');

    const badHeight = validateContainer({ ...DEFAULT_CONTAINER, height: 100 });
    assert.equal(badHeight.ok, false);
    if (!badHeight.ok) assert.equal(badHeight.error, 'HEIGHT_OUT_OF_RANGE');

    const badPadding = validateContainer({ ...DEFAULT_CONTAINER, padding: -4 });
    assert.equal(badPadding.ok, false);
    if (!badPadding.ok) assert.equal(badPadding.error, 'PADDING_OUT_OF_RANGE');

    const badDir = validateContainer({
      ...DEFAULT_CONTAINER,
      direction: 'diagonal' as FlexContainer['direction'],
    });
    assert.equal(badDir.ok, false);
    if (!badDir.ok) assert.equal(badDir.error, 'INVALID_CONTAINER_PROPERTY');

    const badOrder = validateItem({ ...createDefaultItem(1), order: 11 });
    assert.equal(badOrder.ok, false);
    if (!badOrder.ok) assert.equal(badOrder.error, 'ORDER_OUT_OF_RANGE');

    const badGrow = validateItem({ ...createDefaultItem(1), flexGrow: -1 });
    assert.equal(badGrow.ok, false);
    if (!badGrow.ok) assert.equal(badGrow.error, 'GROW_OUT_OF_RANGE');

    const badShrink = validateItem({ ...createDefaultItem(1), flexShrink: 12 });
    assert.equal(badShrink.ok, false);
    if (!badShrink.ok) assert.equal(badShrink.error, 'SHRINK_OUT_OF_RANGE');

    const badMinW = validateItem({ ...createDefaultItem(1), minWidth: 500 });
    assert.equal(badMinW.ok, false);
    if (!badMinW.ok) assert.equal(badMinW.error, 'MIN_WIDTH_OUT_OF_RANGE');

    const badAlignSelf = validateItem({
      ...createDefaultItem(1),
      alignSelf: 'middle' as FlexItem['alignSelf'],
    });
    assert.equal(badAlignSelf.ok, false);
    if (!badAlignSelf.ok) assert.equal(badAlignSelf.error, 'INVALID_ITEM_PROPERTY');

    const emptyItems = validateItems([]);
    assert.equal(emptyItems.ok, false);
    if (!emptyItems.ok) assert.equal(emptyItems.error, 'ITEM_COUNT_OUT_OF_RANGE');

    const tooMany = Array.from({ length: MAX_ITEMS + 1 }, (_, i) => createDefaultItem(i + 1));
    const manyRes = validateItems(tooMany);
    assert.equal(manyRes.ok, false);
    if (!manyRes.ok) assert.equal(manyRes.error, 'ITEM_COUNT_OUT_OF_RANGE');

    const nanRes = validateContainer({ ...DEFAULT_CONTAINER, columnGap: Number.NaN });
    assert.equal(nanRes.ok, false);
    if (!nanRes.ok) assert.equal(nanRes.error, 'GAP_OUT_OF_RANGE');
  });

  it('keeps formatted flex-basis values valid when the number is NaN', () => {
    assert.equal(formatFlexBasis('px', Number.NaN), '0px');
    assert.equal(formatFlexBasis('percent', Number.NaN), '0%');
    assert.equal(parseFlexBasis(formatFlexBasis('px', Number.NaN)).ok, true);
  });

  it('rejects a fractional item order, because CSS order takes an integer', () => {
    const fractional = validateItem({ ...createDefaultItem(1), order: 2.5 });
    assert.equal(fractional.ok, false);
    if (!fractional.ok) assert.equal(fractional.error, 'ORDER_OUT_OF_RANGE');
    assert.equal(validateItem({ ...createDefaultItem(1), order: 2 }).ok, true);
    const css = generateCss(DEFAULT_CONTAINER, [{ ...createDefaultItem(1), order: 2.5 }], false);
    assert.equal(css.ok, false);
  });

  it('exports border-box for the container and every item, like the preview stage', () => {
    // No padding and no item overrides: the case where no item rule is otherwise emitted.
    const container: FlexContainer = { ...DEFAULT_CONTAINER, padding: 0 };
    const items = [createDefaultItem(1), createDefaultItem(2, { flexGrow: 1 })];
    for (const verbose of [false, true]) {
      const css = generateCss(container, items, verbose);
      if (!css.ok) assert.fail(css.error);
      assert.match(css.value, /\.flex-container \{[^}]*box-sizing: border-box;/);
      assert.match(css.value, /\.flex-item \{\n  box-sizing: border-box;\n\}/);

      const tw = generateTailwind(container, items, verbose);
      if (!tw.ok) assert.fail(tw.error);
      const classLists = [...tw.value.matchAll(/<div class="([^"]*)"/g)].map((m) => m[1].split(' '));
      assert.equal(classLists.length, items.length + 1);
      for (const classes of classLists) assert.ok(classes.includes('box-border'));
    }
  });

  it('keeps min-width at the CSS default auto in verbose output until a value is set', () => {
    const items = [createDefaultItem(1), createDefaultItem(2, { minWidth: 1 })];
    const css = generateCss(DEFAULT_CONTAINER, items, true);
    if (!css.ok) assert.fail(css.error);
    assert.deepEqual(css.value.match(/min-width: [^;]+/g), ['min-width: auto', 'min-width: 1px']);

    const tw = generateTailwind(DEFAULT_CONTAINER, items, true);
    if (!tw.ok) assert.fail(tw.error);
    assert.deepEqual(tw.value.match(/min-w-\[[^\]]+\]/g), ['min-w-[auto]', 'min-w-[1px]']);

    const bad = generateCss(DEFAULT_CONTAINER, [createDefaultItem(1, { minWidth: -1 })], true);
    assert.equal(bad.ok, false);
  });

  it('wraps the downloaded HTML in a UTF-8 page that links the downloaded CSS', () => {
    const fragment = generateHtml([createDefaultItem(1, { label: '항목 <1>' })]);
    if (!fragment.ok) assert.fail(fragment.error);
    const page = toHtmlDocument(fragment.value, 'flexbox-layout.css');
    assert.ok(page.startsWith('<!doctype html>\n'));
    assert.ok(page.includes('<meta charset="utf-8">'));
    assert.ok(page.includes('<link rel="stylesheet" href="flexbox-layout.css">'));
    assert.ok(page.includes(`<body>\n${fragment.value}\n</body>`));
    assert.ok(page.includes('항목 &lt;1&gt;'));
    // No items means no fragment, so the download stays disabled.
    assert.equal(toHtmlDocument('', 'flexbox-layout.css'), '');
  });

  it('computes nextItemId and detects item overrides accurately', () => {
    const base = createDefaultItem(1);
    assert.equal(itemHasOverrides(base), false);
    assert.equal(itemHasOverrides({ ...base, order: 1 }), true);
    assert.equal(itemHasOverrides({ ...base, minWidth: 80 }), true);
    assert.equal(nextItemId([]), 1);
    assert.equal(nextItemId([createDefaultItem(2), createDefaultItem(5), createDefaultItem(3)]), 6);
  });
});
