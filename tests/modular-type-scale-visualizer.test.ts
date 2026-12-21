import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildClampExpression,
  computeLetterSpacingEm,
  computeLineHeight,
  computeMeasureCh,
  computeScale,
  createDefaultConfig,
  generateCssExport,
  generateDesignTokensJson,
  generateExport,
  generateScssExport,
  generateTailwindV4Export,
  getStepName,
  RATIO_PRESETS,
  resolveRatio,
  validateConfig,
} from '../src/apps/modular-type-scale-visualizer/typeScale.ts';

test('ratio presets match classic musical and typographic ratios', () => {
  assert.equal(RATIO_PRESETS.length, 8);
  assert.equal(resolveRatio('minor-second', 1.3), 1.067);
  assert.equal(resolveRatio('major-second', 1.3), 1.125);
  assert.equal(resolveRatio('minor-third', 1.3), 1.2);
  assert.equal(resolveRatio('major-third', 1.3), 1.25);
  assert.equal(resolveRatio('perfect-fourth', 1.3), 1.333);
  assert.equal(resolveRatio('augmented-fourth', 1.3), 1.414);
  assert.equal(resolveRatio('perfect-fifth', 1.3), 1.5);
  assert.equal(resolveRatio('golden-ratio', 1.3), 1.618);
  assert.equal(resolveRatio('custom', 1.275), 1.275);
});

test('default worked example computes exact steps, fluid clamp, and optical metrics', () => {
  const cfg = createDefaultConfig();
  const scale = computeScale(cfg);

  assert.equal(scale.hasErrors, false);
  assert.equal(scale.desktopRatio, 1.25);
  assert.equal(scale.mobileRatio, 1.125);
  assert.equal(scale.steps.length, 9); // steps -2 .. +6

  const body = scale.steps.find((s) => s.index === 0);
  assert.ok(body);
  assert.equal(body.name, 'body');
  assert.equal(body.desktopPx, 16);
  assert.equal(body.mobilePx, 16);
  assert.equal(body.desktopRem, 1);
  assert.equal(body.lineHeight, 1.6);
  assert.equal(body.letterSpacingEm, 0);
  assert.equal(body.measureCh, 65);
  assert.equal(body.cssValue, '1rem');

  const h1 = scale.steps.find((s) => s.index === 6);
  assert.ok(h1);
  assert.equal(h1.name, 'h1');
  assert.equal(h1.desktopPx, 61.04);
  assert.equal(h1.desktopRem, 3.815);
  assert.equal(h1.mobilePx, 32.44);
  assert.equal(h1.mobileRem, 2.027);
  assert.equal(h1.lineHeight, 1.05);
  assert.equal(h1.letterSpacingEm, -0.031);
  assert.equal(h1.measureCh, 20);
  assert.equal(h1.cssValue, 'clamp(2.027rem, 1.328rem + 3.109vw, 3.815rem)');

  const xs = scale.steps.find((s) => s.index === -2);
  assert.ok(xs);
  assert.equal(xs.name, 'xs');
  assert.equal(xs.desktopPx, 10.24);
  assert.equal(xs.mobilePx, 12.64);
  // Reversed mobile > desktop handled cleanly: min bound is smaller desktopPx
  assert.match(xs.clampCss, /^clamp\(0\.64rem, .+ - .+vw, 0\.79rem\)$/);

  assert.equal(scale.minPx, 10.24);
  assert.equal(scale.maxPx, 61.04);
  assert.equal(scale.scaleRangeFactor, 5.96);
});

test('clamp expression evaluates accurately at 360px and 1280px viewports', () => {
  const { css, slopeVw, interceptRem } = buildClampExpression(32.44, 61.04, 360, 1280, 16);
  assert.equal(css, 'clamp(2.027rem, 1.328rem + 3.109vw, 3.815rem)');
  const at360 = interceptRem * 16 + (slopeVw / 100) * 360;
  const at1280 = interceptRem * 16 + (slopeVw / 100) * 1280;
  assert.ok(Math.abs(at360 - 32.44) < 0.05, `at360=${at360}`);
  assert.ok(Math.abs(at1280 - 61.04) < 0.05, `at1280=${at1280}`);
});

test('root rem 10px (62.5%) divides pixel values by 10 cleanly', () => {
  const cfg = { ...createDefaultConfig(), rootRemPx: 10 as const, fluidEnabled: false };
  const scale = computeScale(cfg);
  const body = scale.steps.find((s) => s.index === 0);
  const h1 = scale.steps.find((s) => s.index === 6);
  assert.equal(body?.desktopRem, 1.6);
  assert.equal(body?.cssValue, '1.6rem');
  assert.equal(h1?.desktopRem, 6.104);
  assert.equal(h1?.cssValue, '6.104rem');
});

test('naming presets produce expected step tokens', () => {
  assert.equal(getStepName(6, 'semantic', 6), 'h1');
  assert.equal(getStepName(0, 'semantic', 6), 'body');
  assert.equal(getStepName(-2, 'semantic', 6), 'xs');
  assert.equal(getStepName(3, 'semantic', 3), 'h1');
  assert.equal(getStepName(7, 'semantic', 8), 'display');
  assert.equal(getStepName(8, 'semantic', 8), 'display-lg');

  assert.equal(getStepName(6, 'tshirt', 6), '5xl');
  assert.equal(getStepName(0, 'tshirt', 6), 'base');
  assert.equal(getStepName(-2, 'tshirt', 6), 'xs');

  assert.equal(getStepName(6, 'numeric', 6), 'step-6');
  assert.equal(getStepName(0, 'numeric', 6), 'step-0');
  assert.equal(getStepName(-2, 'numeric', 6), 'step--2');
});

test('optical metrics tighten line-height, tracking, and measure monotonically', () => {
  assert.equal(computeLineHeight(12), 1.6);
  assert.equal(computeLineHeight(16), 1.6);
  assert.ok(computeLineHeight(32) < 1.6 && computeLineHeight(32) > 1.05);
  assert.equal(computeLineHeight(61.04), 1.05);
  assert.equal(computeLineHeight(84), 1.05);

  assert.ok(computeLetterSpacingEm(10) > 0);
  assert.equal(computeLetterSpacingEm(16), 0);
  assert.ok(computeLetterSpacingEm(48) < 0);
  assert.equal(computeLetterSpacingEm(61.04), -0.031);

  assert.equal(computeMeasureCh(12), 60);
  assert.equal(computeMeasureCh(16), 65);
  assert.ok(computeMeasureCh(36) < 65);
  assert.ok(computeMeasureCh(64) <= 20);
});

test('roundPx option snaps computed pixel sizes to integers', () => {
  const cfg = { ...createDefaultConfig(), roundPx: true, fluidEnabled: false };
  const scale = computeScale(cfg);
  for (const step of scale.steps) {
    assert.equal(Number.isInteger(step.desktopPx), true);
    assert.equal(Number.isInteger(step.mobilePx), true);
  }
});

test('validation catches out-of-range inputs and inverted viewports', () => {
  const bad = {
    ...createDefaultConfig(),
    desktopBasePx: 8,
    mobileBasePx: 30,
    desktopRatioPreset: 'custom' as const,
    desktopCustomRatio: 2.5,
    mobileRatioPreset: 'custom' as const,
    mobileCustomRatio: 0.9,
    minViewportPx: 900,
    maxViewportPx: 600,
    stepsAbove: 10,
    stepsBelow: -1,
  };
  const errors = validateConfig(bad);
  assert.equal(errors.desktopBasePx, true);
  assert.equal(errors.mobileBasePx, true);
  assert.equal(errors.desktopRatio, true);
  assert.equal(errors.mobileRatio, true);
  assert.equal(errors.minViewportPx, true);
  assert.equal(errors.maxViewportPx, true);
  assert.equal(errors.viewportOrder, true);
  assert.equal(errors.stepsAbove, true);
  assert.equal(errors.stepsBelow, true);

  const clamped = computeScale(bad);
  assert.equal(clamped.hasErrors, true);
  assert.ok(clamped.steps.length >= 4);
});

test('export generators produce valid CSS, Tailwind v4, SCSS, and W3C JSON', () => {
  const cfg = createDefaultConfig();
  const scale = computeScale(cfg);

  const css = generateCssExport(cfg, scale);
  assert.match(css, /:root \{/);
  assert.match(css, /--font-size-h1: clamp\(/);
  assert.match(css, /--line-height-body: 1\.6;/);
  assert.match(css, /--tracking-h1: -0\.031em;/);
  assert.match(css, /--measure-body: 65ch;/);

  const tw = generateTailwindV4Export(cfg, scale);
  assert.match(tw, /@theme \{/);
  assert.match(tw, /--text-h1: clamp\(/);
  assert.match(tw, /--text-h1--line-height: 1\.05;/);
  assert.match(tw, /--text-h1--letter-spacing: -0\.031em;/);

  const scss = generateScssExport(cfg, scale);
  assert.match(scss, /\$type-scale: \(/);
  assert.match(scss, /'h1': \(/);
  assert.match(scss, /'measure': 20ch,/);

  const tokensRaw = generateDesignTokensJson(cfg, scale);
  const parsed = JSON.parse(tokensRaw) as {
    typography: {
      fontSize: Record<string, { $type: string; $value: string }>;
      lineHeight: Record<string, { $type: string; $value: number }>;
      letterSpacing: Record<string, { $type: string; $value: string }>;
      measure: Record<string, { $type: string; $value: string }>;
    };
    meta: { desktopBasePx: number; desktopRatio: number; mobileRatio: number };
  };
  assert.equal(parsed.typography.fontSize.h1.$type, 'dimension');
  assert.equal(parsed.typography.fontSize.body.$value, '1rem');
  assert.equal(parsed.typography.lineHeight.h1.$value, 1.05);
  assert.equal(parsed.typography.letterSpacing.body.$value, '0em');
  assert.equal(parsed.typography.measure.body.$value, '65ch');
  assert.equal(parsed.meta.desktopRatio, 1.25);

  const cssOut = generateExport('css', cfg, scale);
  const twOut = generateExport('tailwind', cfg, scale);
  const scssOut = generateExport('scss', cfg, scale);
  const jsonOut = generateExport('tokens', cfg, scale);
  assert.equal(cssOut.filename, 'type-scale.css');
  assert.equal(twOut.filename, 'type-scale-tailwind.css');
  assert.equal(scssOut.filename, 'type-scale.scss');
  assert.equal(jsonOut.filename, 'type-scale.tokens.json');
});
