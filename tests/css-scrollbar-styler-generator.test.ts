import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PRESETS,
  applyPreset,
  classifyNonTextContrast,
  createDefaultConfig,
  estimateGzipBytes,
  evaluateContrast,
  generateBundle,
  generateCrossBrowserCss,
  generateStandardCss,
  generateTailwindV4Css,
  generateWebkitCss,
  getContrastRatio,
  isValidHexColor,
  isValidSelector,
  isValidUtilityName,
  measureUtf8Bytes,
  normalizeHex6,
  sanitizeSelector,
  sanitizeUtilityName,
  validateConfig,
} from '../src/apps/css-scrollbar-styler-generator/scrollbar.ts';

describe('css-scrollbar-styler-generator presets & worked example', () => {
  it('defines exactly 8 unique curated presets and every preset produces valid CSS', () => {
    assert.equal(PRESETS.length, 8);
    const ids = new Set(PRESETS.map((p) => p.id));
    assert.equal(ids.size, 8);

    const base = createDefaultConfig();
    for (const preset of PRESETS) {
      const cfg = applyPreset(base, preset.id);
      const bundle = generateBundle(cfg, preset.backdrop);
      assert.equal(bundle.isValid, true, `Preset ${preset.id} should be valid`);
      assert.ok(bundle.crossBrowser.length > 0);
      assert.ok(bundle.standard.length > 0);
      assert.ok(bundle.webkit.length > 0);
      assert.ok(bundle.tailwind.length > 0);
      assert.equal(bundle.browsers.length, 5);
    }
  });

  it('matches the exact worked example numbers for default Minimal Light preset', () => {
    const cfg = createDefaultConfig();
    const bundle = generateBundle(cfg, 'light');

    assert.equal(bundle.isValid, true);
    assert.equal(bundle.stats['cross-browser'].bytes, 747);
    assert.equal(bundle.stats['cross-browser'].gzipEstimate, 411);
    assert.equal(bundle.stats['cross-browser'].lines, 39);
    assert.equal(bundle.stats.standard.bytes, 79);
    assert.equal(bundle.stats.standard.lines, 4);
    assert.equal(bundle.stats.webkit.bytes, 608);
    assert.equal(bundle.stats.webkit.lines, 32);
    assert.equal(bundle.stats.tailwind.bytes, 713);
    assert.equal(bundle.stats.tailwind.lines, 33);

    assert.equal(bundle.contrast.thumbVsTrack.ratio, 4.34);
    assert.equal(bundle.contrast.thumbVsTrack.status, 'pass');
    assert.equal(bundle.contrast.hoverVsTrack.ratio, 6.92);
    assert.equal(bundle.contrast.hoverVsTrack.status, 'strong');
    assert.equal(bundle.contrast.activeVsTrack.ratio, 9.45);
    assert.equal(bundle.contrast.activeVsTrack.status, 'strong');
    assert.equal(bundle.contrast.allPass, true);
  });

  it('keeps high-contrast preset strongly above WCAG 3:1 across all states', () => {
    const cfg = applyPreset(createDefaultConfig(), 'high-contrast');
    const contrast = evaluateContrast(cfg, 'light');
    assert.equal(contrast.thumbVsTrack.status, 'strong');
    assert.equal(contrast.hoverVsTrack.status, 'strong');
    assert.equal(contrast.activeVsTrack.status, 'strong');
    assert.ok(contrast.thumbVsTrack.ratio >= 15);
  });
});

describe('cross-browser CSS, standard W3C, WebKit, and Tailwind v4 generation', () => {
  it('wraps standard rules in @supports guard by default to protect Chrome 121+ WebKit styling', () => {
    const cfg = applyPreset(createDefaultConfig(), 'floating-pill');
    const css = generateCrossBrowserCss(cfg);

    assert.match(css, /scrollbar-gutter: stable;/);
    assert.match(css, /@supports not \(selector\(::-webkit-scrollbar\)\)/);
    assert.match(css, /scrollbar-width: thin;/);
    assert.match(css, /scrollbar-color: #4f46e5 #eef2ff;/);
    assert.match(css, /\.custom-scroll::-webkit-scrollbar-thumb/);
    assert.match(css, /border: 3px solid #eef2ff;/);
    assert.match(css, /background-clip: content-box;/);
  });

  it('emits standard and WebKit rules side-by-side in universal mode', () => {
    const cfg = {
      ...createDefaultConfig(),
      compatibilityMode: 'universal' as const,
      scrollbarGutter: 'stable both-edges' as const,
    };
    const css = generateCrossBrowserCss(cfg);

    assert.doesNotMatch(css, /@supports/);
    assert.match(css, /scrollbar-width: thin;/);
    assert.match(css, /scrollbar-color: #64748b #f1f5f9;/);
    assert.match(css, /scrollbar-gutter: stable both-edges;/);
    assert.match(css, /::-webkit-scrollbar-thumb:hover/);
    assert.match(css, /::-webkit-scrollbar-thumb:active/);
  });

  it('generates clean hidden scrollbar CSS when standardWidth is none', () => {
    const cfg = applyPreset(createDefaultConfig(), 'hidden');
    assert.equal(generateStandardCss(cfg), '.custom-scroll {\n  scrollbar-width: none;\n}');
    assert.match(generateWebkitCss(cfg), /display: none;/);
    assert.match(generateWebkitCss(cfg), /width: 0;/);
    assert.match(generateCrossBrowserCss(cfg), /scrollbar-width: none;/);
    assert.match(generateTailwindV4Css(cfg), /@utility scrollbar-custom/);
    assert.match(generateTailwindV4Css(cfg), /&::-webkit-scrollbar/);
  });

  it('handles comma-separated selectors cleanly in WebKit pseudo-element output', () => {
    const cfg = {
      ...createDefaultConfig(),
      selector: '.panel-a, .panel-b',
      hideButtons: false,
      styleCorner: false,
    };
    const webkit = generateWebkitCss(cfg);

    assert.match(webkit, /\.panel-a::-webkit-scrollbar,\n\.panel-b::-webkit-scrollbar/);
    assert.doesNotMatch(webkit, /::-webkit-scrollbar-button/);
    assert.doesNotMatch(webkit, /::-webkit-scrollbar-corner/);
  });

  it('supports transparent tracks and independent thumb border color', () => {
    const cfg = {
      ...createDefaultConfig(),
      trackTransparent: true,
      thumbBorderMatchesTrack: false,
      thumbBorderColor: '#0ea5e9',
      thumbBorderWidth: 2,
    };
    const css = generateCrossBrowserCss(cfg);

    assert.match(css, /background: transparent;/);
    assert.match(css, /scrollbar-color: #64748b transparent;/);
    assert.match(css, /border: 2px solid #0ea5e9;/);
  });

  it('generates valid Tailwind v4 @utility syntax with nested rules', () => {
    const cfg = {
      ...applyPreset(createDefaultConfig(), 'obsidian-dark'),
      tailwindUtilityName: 'scroll-dark-rail',
    };
    const tw = generateTailwindV4Css(cfg);

    assert.match(tw, /^@utility scroll-dark-rail \{/);
    assert.match(tw, /  scrollbar-gutter: stable;/);
    assert.match(tw, /  &::-webkit-scrollbar \{/);
    assert.match(tw, /  &::-webkit-scrollbar-thumb \{/);
    assert.match(tw, /  @supports not \(selector\(::-webkit-scrollbar\)\) \{/);
    assert.ok(tw.endsWith('}'));
  });
});

describe('WCAG SC 1.4.11 contrast checker & byte metrics', () => {
  it('computes accurate contrast ratios and classification thresholds', () => {
    assert.equal(getContrastRatio('#000000', '#ffffff'), 21);
    assert.equal(getContrastRatio('#ffffff', '#ffffff'), 1);
    assert.equal(classifyNonTextContrast(4.5), 'strong');
    assert.equal(classifyNonTextContrast(3.0), 'pass');
    assert.equal(classifyNonTextContrast(2.99), 'fail');
  });

  it('uses preview backdrop hex when track is transparent', () => {
    const cfg = {
      ...createDefaultConfig(),
      trackTransparent: true,
      thumbColor: '#cbd5e1',
    };
    const onLight = evaluateContrast(cfg, 'light');
    const onDark = evaluateContrast(cfg, 'dark');

    assert.equal(onLight.effectiveTrackHex, '#ffffff');
    assert.equal(onLight.thumbVsTrack.status, 'fail');
    assert.equal(onDark.effectiveTrackHex, '#0f172a');
    assert.equal(onDark.thumbVsTrack.status, 'strong');
  });

  it('measures UTF-8 bytes accurately and returns bounded gzip estimates', () => {
    assert.equal(measureUtf8Bytes(''), 0);
    assert.equal(measureUtf8Bytes('abc'), 3);
    assert.equal(measureUtf8Bytes('viền'), 6);
    assert.equal(estimateGzipBytes(''), 0);
    const sample = generateCrossBrowserCss(createDefaultConfig());
    const gz = estimateGzipBytes(sample);
    assert.ok(gz > 0 && gz <= measureUtf8Bytes(sample));
  });
});

describe('validation & sanitization', () => {
  it('validates and sanitizes CSS selectors safely', () => {
    assert.equal(isValidSelector('.custom-scroll'), true);
    assert.equal(isValidSelector('#sidebar, .code-block'), true);
    assert.equal(isValidSelector(':root'), true);
    assert.equal(isValidSelector('[data-scroll="thin"]'), true);

    assert.equal(isValidSelector(''), false);
    assert.equal(isValidSelector('.foo { color: red; }'), false);
    assert.equal(isValidSelector('.foo; background: red'), false);
    assert.equal(isValidSelector('<script>'), false);
    assert.equal(sanitizeSelector('  .a   .b  '), '.a .b');
    assert.equal(sanitizeSelector('a'.repeat(65)), '');
  });

  it('validates Tailwind v4 utility names and hex colors', () => {
    assert.equal(isValidUtilityName('scrollbar-custom'), true);
    assert.equal(isValidUtilityName('ScrollBad'), false);
    assert.equal(isValidUtilityName('1-bad'), false);
    assert.equal(sanitizeUtilityName(' My Custom_Scroll! '), 'my-custom-scroll-');

    assert.equal(isValidHexColor('#abc'), true);
    assert.equal(isValidHexColor('#1D4ED8'), true);
    assert.equal(isValidHexColor('#12345'), false);
    assert.equal(isValidHexColor('blue'), false);
    assert.equal(normalizeHex6('#0f8'), '#00ff88');
  });

  it('reports field-level validation errors for out-of-bounds configs and invalid fields', () => {
    const bad = {
      ...createDefaultConfig(),
      selector: '.bad { }',
      tailwindUtilityName: 'Bad Utility',
      thumbColor: 'not-a-color',
      thumbHoverColor: '#zz1122',
      thumbActiveColor: '#12',
      trackColor: '#gggggg',
      webkitSize: 40,
      thumbRadius: -1,
      trackRadius: 99,
      thumbBorderWidth: 12,
    };
    const errors = validateConfig(bad);

    assert.equal(errors.selector, 'invalidSelector');
    assert.equal(errors.tailwindUtilityName, 'invalidUtilityName');
    assert.equal(errors.thumbColor, 'invalidHexColor');
    assert.equal(errors.thumbHoverColor, 'invalidHexColor');
    assert.equal(errors.thumbActiveColor, 'invalidHexColor');
    assert.equal(errors.trackColor, 'invalidHexColor');
    assert.equal(errors.webkitSize, 'invalidSizeBounds');
    assert.equal(errors.thumbRadius, 'invalidRadiusBounds');
    assert.equal(errors.trackRadius, 'invalidRadiusBounds');
    assert.equal(errors.thumbBorderWidth, 'invalidBorderBounds');

    const bundle = generateBundle(bad, 'light');
    assert.equal(bundle.isValid, false);
  });
});
