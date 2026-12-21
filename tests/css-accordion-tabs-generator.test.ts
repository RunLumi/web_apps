import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BOUNDS,
  PALETTE_PRESETS,
  buildAccordionCss,
  buildAccordionHtml,
  buildTabsCss,
  buildTabsHtml,
  contrastRatio,
  createDefaultConfig,
  escapeHtml,
  estimateGzipBytes,
  evaluateContrast,
  generateOutput,
  getBestOnColor,
  getWcagLevel,
  isValidHexColor,
  isValidPrefix,
  normalizeHex6,
  sanitizePrefix,
  utf8ByteLength,
  validateConfig,
} from '../src/apps/css-accordion-tabs-generator/generator.ts';

test('default worked example matches exact documented metrics and contrast', () => {
  const cfg = createDefaultConfig();
  const out = generateOutput(cfg);

  assert.equal(out.metrics.htmlBytes, 1282);
  assert.equal(out.metrics.cssBytes, 2487);
  assert.equal(out.metrics.combinedBytes, 4804);
  assert.equal(out.metrics.htmlGzipBytes, 592);
  assert.equal(out.metrics.cssGzipBytes, 922);
  assert.equal(out.metrics.combinedGzipBytes, 1752);

  assert.equal(out.contrast.accentOnSurface.ratio, 6.7);
  assert.equal(out.contrast.accentOnSurface.level, 'AA');
  assert.equal(out.contrast.onAccent.fg, '#ffffff');
  assert.equal(out.contrast.onAccent.ratio, 6.7);
  assert.equal(out.contrast.bodyOnSurface.ratio, 14.64);
  assert.equal(out.contrast.bodyOnSurface.level, 'AAA');
});

test('escapes XSS payloads in accordion and tabs HTML output', () => {
  const payload = `<script>alert("xss")</script> & 'quote'`;
  const escaped = escapeHtml(payload);
  assert.equal(
    escaped,
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;quote&#39;',
  );

  const cfg = createDefaultConfig([
    { id: '1', title: payload, body: `<img src=x onerror="evil()">` },
    { id: '2', title: 'Safe <b>title</b>', body: `a & b > c < d` },
  ]);

  const accHtml = buildAccordionHtml(cfg);
  assert.ok(!accHtml.includes('<script>'));
  assert.ok(!accHtml.includes('<img '));
  assert.ok(accHtml.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
  assert.ok(accHtml.includes('&lt;img src=x onerror=&quot;evil()&quot;&gt;'));

  const tabsHtml = buildTabsHtml({ ...cfg, mode: 'tabs' });
  assert.ok(!tabsHtml.includes('<script>'));
  assert.ok(!tabsHtml.includes('<img '));
  assert.ok(tabsHtml.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
});

test('accordion exclusive name grouping and defaultOpenIndex work correctly', () => {
  const base = createDefaultConfig();

  const exclusiveHtml = buildAccordionHtml({ ...base, exclusive: true, defaultOpenIndex: 1, prefix: 'faq' });
  assert.equal((exclusiveHtml.match(/name="faq-accordion"/g) ?? []).length, base.items.length);
  assert.equal((exclusiveHtml.match(/ open>/g) ?? []).length, 1);

  const openMatches = exclusiveHtml.split('\n').filter((line) => line.includes('<details'));
  assert.ok(!openMatches[0].includes(' open'));
  assert.ok(openMatches[1].includes(' open'));
  assert.ok(!openMatches[2].includes(' open'));

  const nonExclusiveHtml = buildAccordionHtml({ ...base, exclusive: false, defaultOpenIndex: -1 });
  assert.ok(!nonExclusiveHtml.includes('name='));
  assert.ok(!nonExclusiveHtml.includes(' open'));
});

test('accordion smooth animation, icon styles, and logical positions', () => {
  const base = createDefaultConfig();

  const smoothCss = buildAccordionCss({ ...base, smoothAnimation: true });
  assert.ok(smoothCss.includes('interpolate-size: allow-keywords;'));
  assert.ok(smoothCss.includes('::details-content'));

  const instantCss = buildAccordionCss({ ...base, smoothAnimation: false });
  assert.ok(!instantCss.includes('interpolate-size'));
  assert.ok(!instantCss.includes('::details-content'));

  const startChevron = buildAccordionCss({ ...base, iconStyle: 'chevron', iconPosition: 'start' });
  assert.ok(startChevron.includes('.ui-accordion__trigger::before'));
  assert.ok(startChevron.includes('border-inline-end: 2px solid currentColor;'));
  assert.ok(startChevron.includes('border-block-end: 2px solid currentColor;'));

  const plusMinus = buildAccordionCss({ ...base, iconStyle: 'plus-minus', iconPosition: 'end' });
  assert.ok(plusMinus.includes('.ui-accordion__trigger::after'));
  assert.ok(plusMinus.includes('content: "+";'));
  assert.ok(plusMinus.includes('content: "\\2212";'));

  const arrowCss = buildAccordionCss({ ...base, iconStyle: 'arrow', iconPosition: 'end' });
  assert.ok(arrowCss.includes('content: "\\2192";'));

  const noneCss = buildAccordionCss({ ...base, iconStyle: 'none' });
  assert.ok(!noneCss.includes('::before {'));
  assert.ok(!noneCss.includes('::after {'));
});

test('generated CSS uses logical properties and avoids physical left/right rules', () => {
  const base = createDefaultConfig();
  const forbidden = /\b(padding-left|padding-right|margin-left|margin-right|border-left|border-right|left:|right:)\b/;

  const accCss = buildAccordionCss(base);
  assert.ok(!forbidden.test(accCss), 'Accordion CSS should not contain physical left/right properties');
  assert.ok(accCss.includes('padding-inline:'));
  assert.ok(accCss.includes('padding-block:'));

  for (const tabStyle of ['pill', 'underline', 'segmented', 'boxed'] as const) {
    for (const tabOrientation of ['horizontal', 'vertical'] as const) {
      const tabsCss = buildTabsCss({ ...base, mode: 'tabs', tabStyle, tabOrientation });
      assert.ok(
        !forbidden.test(tabsCss),
        `Tabs CSS (${tabStyle}/${tabOrientation}) should not contain physical left/right properties`,
      );
    }
  }
});

test('pure-CSS tabs generate accessible radio + :has() markup for all styles', () => {
  const base = createDefaultConfig();
  const html = buildTabsHtml({ ...base, mode: 'tabs', prefix: 'nav' });

  assert.equal((html.match(/type="radio"/g) ?? []).length, base.items.length);
  assert.ok(html.includes('role="tablist"'));
  assert.ok(html.includes('role="tab"'));
  assert.ok(html.includes('role="tabpanel"'));
  assert.ok(html.includes('id="nav-tab-1" checked'));

  const pillCss = buildTabsCss({ ...base, mode: 'tabs', tabStyle: 'pill', fadeIn: true, tabWidth: 'full' });
  assert.ok(pillCss.includes(':has(#ui-tab-1:checked)'));
  assert.ok(pillCss.includes('border-radius: 999px;'));
  assert.ok(pillCss.includes('flex: 1 1 0;'));
  assert.ok(pillCss.includes('@keyframes ui-tab-fade'));

  const vertUnderline = buildTabsCss({
    ...base,
    mode: 'tabs',
    tabStyle: 'underline',
    tabOrientation: 'vertical',
    fadeIn: false,
  });
  assert.ok(vertUnderline.includes('grid-template-columns:'));
  assert.ok(vertUnderline.includes('border-inline-end-color: var(--ui-accent);'));
  assert.ok(!vertUnderline.includes('@keyframes'));
  assert.ok(vertUnderline.includes('@media (max-width: 640px)'));
});

test('reduced motion media query toggles cleanly', () => {
  const base = createDefaultConfig();

  assert.ok(buildAccordionCss({ ...base, reducedMotion: true }).includes('@media (prefers-reduced-motion: reduce)'));
  assert.ok(!buildAccordionCss({ ...base, reducedMotion: false }).includes('prefers-reduced-motion'));

  assert.ok(buildTabsCss({ ...base, mode: 'tabs', reducedMotion: true }).includes('@media (prefers-reduced-motion: reduce)'));
  assert.ok(!buildTabsCss({ ...base, mode: 'tabs', reducedMotion: false }).includes('prefers-reduced-motion'));
});

test('WCAG 2.1 contrast calculation and palette presets', () => {
  assert.equal(Number(contrastRatio('#000000', '#ffffff').toFixed(2)), 21);
  assert.equal(getWcagLevel(21), 'AAA');
  assert.equal(getWcagLevel(5.0), 'AA');
  assert.equal(getWcagLevel(3.5), 'AA Large');
  assert.equal(getWcagLevel(2.1), 'Fail');

  assert.equal(getBestOnColor('#1d4ed8'), '#ffffff');
  assert.equal(getBestOnColor('#38bdf8'), '#0f172a');

  for (const preset of PALETTE_PRESETS) {
    const cfg = createDefaultConfig();
    const report = evaluateContrast({
      ...cfg,
      surface: preset.surface,
      accent: preset.accent,
      text: preset.text,
    });
    assert.ok(report.bodyOnSurface.ratio >= 7, `${preset.id} body contrast should meet AAA`);
    assert.ok(report.accentOnSurface.ratio >= 4.5, `${preset.id} accent contrast should meet AA`);
    assert.ok(report.onAccent.ratio >= 4.5, `${preset.id} text-on-accent contrast should meet AA`);
  }
});

test('validation, hex normalization, and prefix sanitization handle edge cases', () => {
  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('#1D4ED8'), true);
  assert.equal(isValidHexColor('#12345'), false);
  assert.equal(isValidHexColor('blue'), false);
  assert.equal(normalizeHex6('#abc', '#000000'), '#aabbcc');
  assert.equal(normalizeHex6('bad', '#123456'), '#123456');

  assert.equal(isValidPrefix('ui'), true);
  assert.equal(isValidPrefix('my_comp-1'), true);
  assert.equal(isValidPrefix('1invalid'), false);
  assert.equal(isValidPrefix('BadCase'), false);
  assert.equal(isValidPrefix('a'.repeat(BOUNDS.maxPrefixLength + 1)), false);
  assert.equal(sanitizePrefix('123 My Comp!!'), 'my-comp-');
  assert.equal(sanitizePrefix('---'), 'ui');

  const cfg = createDefaultConfig();
  assert.deepEqual(validateConfig(cfg), []);

  const invalid = validateConfig({
    ...cfg,
    prefix: '99-bad',
    accent: 'not-hex',
    items: [cfg.items[0]],
  });
  assert.ok(invalid.some((e) => e.field === 'prefix' && e.code === 'invalid-prefix'));
  assert.ok(invalid.some((e) => e.field === 'accent' && e.code === 'invalid-hex'));
  assert.ok(invalid.some((e) => e.field === 'items' && e.code === 'items-bounds'));
});

test('utf8 byte length and gzip estimate are deterministic and compress repetitive CSS', () => {
  const cfg = createDefaultConfig();
  const css = buildAccordionCss(cfg);
  const rawBytes = utf8ByteLength(css);
  const gz1 = estimateGzipBytes(css);
  const gz2 = estimateGzipBytes(css);

  assert.equal(gz1, gz2);
  assert.ok(gz1 > 0 && gz1 < rawBytes);
  assert.equal(estimateGzipBytes(''), 0);
  assert.equal(utf8ByteLength('Tiếng Việt'), 14);
});
