import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeAspectRatio,
  computeFitScale,
  computePhysicalResolution,
  computeRulerPercent,
  computeScaleSummary,
  DEFAULT_CUSTOM_BREAKPOINTS,
  DEVICE_PRESETS,
  findMatchingPreset,
  FRAMEWORK_TIERS,
  gcd,
  generateSnippet,
  getFrameworkTiers,
  getOrientation,
  getTemplateLayout,
  hasCustomBreakpointErrors,
  hasDimensionErrors,
  matchActiveBreakpoint,
  rotateDimensions,
  rulerPositionToWidth,
  validateCustomBreakpoints,
  validateDimensions,
} from '../src/apps/viewport-breakpoint-previewer/breakpoints.ts';

describe('viewport-breakpoint-previewer pure logic', () => {
  it('defines accurate Tailwind CSS v4, Bootstrap 5, and Material 3 thresholds', () => {
    assert.deepEqual(
      FRAMEWORK_TIERS.tailwind.map((t) => [t.label, t.minWidth]),
      [
        ['base', 0],
        ['sm', 640],
        ['md', 768],
        ['lg', 1024],
        ['xl', 1280],
        ['2xl', 1536],
      ],
    );

    assert.deepEqual(
      FRAMEWORK_TIERS.bootstrap.map((t) => [t.label, t.minWidth]),
      [
        ['xs', 0],
        ['sm', 576],
        ['md', 768],
        ['lg', 992],
        ['xl', 1200],
        ['xxl', 1400],
      ],
    );

    assert.deepEqual(
      FRAMEWORK_TIERS.material.map((t) => [t.label, t.minWidth]),
      [
        ['compact', 0],
        ['medium', 600],
        ['expanded', 840],
        ['large', 1200],
        ['extra-large', 1600],
      ],
    );
  });

  it('matches the worked example: 1024x768 @2x on Tailwind CSS v4', () => {
    const tiers = getFrameworkTiers('tailwind');
    const summary = matchActiveBreakpoint(1024, tiers);
    assert.equal(summary.active.label, 'lg');
    assert.equal(summary.activeRangeCss, '(min-width: 1024px) and (max-width: 1279px)');
    assert.equal(summary.prev?.label, 'md');
    assert.equal(summary.distanceToPrevPx, 0);
    assert.equal(summary.next?.label, 'xl');
    assert.equal(summary.distanceToNextPx, 256);
    assert.deepEqual(
      summary.tiers.filter((t) => t.isMatched).map((t) => t.tier.label),
      ['base', 'sm', 'md', 'lg'],
    );
    assert.deepEqual(
      summary.tiers.filter((t) => !t.isMatched).map((t) => t.tier.label),
      ['xl', '2xl'],
    );

    const aspect = computeAspectRatio(1024, 768);
    assert.equal(aspect.gcd, 256);
    assert.equal(aspect.exactLabel, '4:3');
    assert.equal(aspect.displayLabel, '4:3');
    assert.equal(aspect.isApproximate, false);

    const physical = computePhysicalResolution(1024, 768, 2);
    assert.equal(physical.width, 2048);
    assert.equal(physical.height, 1536);
    assert.equal(Number(physical.megapixels.toFixed(2)), 3.15);
    assert.equal(getOrientation(1024, 768), 'landscape');

    const dash = getTemplateLayout('dashboard', 1024);
    assert.equal(dash.sidebarMode, 'inline');
    assert.equal(dash.kpiColumns, 2);
    assert.equal(dash.splitAnalytics, true);

    const dashXl = getTemplateLayout('dashboard', 1280);
    assert.equal(dashXl.kpiColumns, 4);
  });

  it('matches the Modern Phone example: 390x844 @3x on Tailwind CSS v4', () => {
    const tiers = getFrameworkTiers('tailwind');
    const summary = matchActiveBreakpoint(390, tiers);
    assert.equal(summary.active.label, 'base');
    assert.equal(summary.activeRangeCss, '(max-width: 639px)');
    assert.equal(summary.prev, null);
    assert.equal(summary.next?.label, 'sm');
    assert.equal(summary.distanceToNextPx, 250);

    const aspect = computeAspectRatio(390, 844);
    assert.equal(aspect.gcd, 2);
    assert.equal(aspect.exactLabel, '195:422');
    assert.equal(aspect.displayLabel, '9:19.5');
    assert.equal(aspect.isApproximate, true);

    const physical = computePhysicalResolution(390, 844, 3);
    assert.equal(physical.width, 1170);
    assert.equal(physical.height, 2532);
    assert.equal(getOrientation(390, 844), 'portrait');

    const dash = getTemplateLayout('dashboard', 390);
    assert.equal(dash.sidebarMode, 'hidden');
    assert.equal(dash.kpiColumns, 1);
    assert.equal(dash.splitAnalytics, false);
  });

  it('handles exact breakpoint boundaries and top tier correctly', () => {
    const tiers = getFrameworkTiers('tailwind');
    assert.equal(matchActiveBreakpoint(639, tiers).active.label, 'base');
    assert.equal(matchActiveBreakpoint(640, tiers).active.label, 'sm');
    assert.equal(matchActiveBreakpoint(767, tiers).active.label, 'sm');
    assert.equal(matchActiveBreakpoint(768, tiers).active.label, 'md');
    assert.equal(matchActiveBreakpoint(1536, tiers).active.label, '2xl');
    assert.equal(matchActiveBreakpoint(1536, tiers).next, null);
    assert.equal(matchActiveBreakpoint(1536, tiers).activeRangeCss, '(min-width: 1536px)');
    assert.equal(matchActiveBreakpoint(2000, tiers).distanceToNextPx, null);
  });

  it('computes GCD and aspect ratios cleanly across common devices', () => {
    assert.equal(gcd(1920, 1080), 120);
    assert.equal(computeAspectRatio(1920, 1080).displayLabel, '16:9');
    assert.equal(computeAspectRatio(1280, 800).displayLabel, '8:5');
    assert.equal(computeAspectRatio(1000, 1000).displayLabel, '1:1');
    assert.equal(getOrientation(800, 800), 'square');
  });

  it('rotates dimensions and matches presets in normal and rotated orientation', () => {
    assert.equal(DEVICE_PRESETS.length, 9);
    assert.deepEqual(rotateDimensions(390, 844), { width: 844, height: 390 });
    assert.deepEqual(rotateDimensions(1920, 1080), { width: 1080, height: 1440 });

    const direct = findMatchingPreset(768, 1024);
    assert.equal(direct?.preset.id, 'tablet-portrait');
    assert.equal(direct?.rotated, false);

    const swapped = findMatchingPreset(844, 390);
    assert.equal(swapped?.preset.id, 'modern-phone');
    assert.equal(swapped?.rotated, true);

    assert.equal(findMatchingPreset(1111, 777), null);
  });

  it('validates dimension bounds and custom breakpoint drafts', () => {
    assert.equal(hasDimensionErrors(validateDimensions(1024, 768)), false);
    assert.equal(validateDimensions(279, 768).width, true);
    assert.equal(validateDimensions(2001, 768).width, true);
    assert.equal(validateDimensions(1024, 319).height, true);
    assert.equal(validateDimensions(1024, 1441).height, true);
    assert.equal(validateDimensions(Number.NaN, 768).width, true);

    assert.equal(hasCustomBreakpointErrors(validateCustomBreakpoints(DEFAULT_CUSTOM_BREAKPOINTS)), false);

    const badCustom = [
      { id: 'bp1', label: 'bad name!', minWidth: 150 },
      { id: 'bp2', label: 'md', minWidth: 768 },
      { id: 'bp3', label: 'MD', minWidth: 768 },
    ];
    const errs = validateCustomBreakpoints(badCustom);
    assert.equal(hasCustomBreakpointErrors(errs), true);
    assert.deepEqual(errs.invalidLabels, ['bp1']);
    assert.deepEqual(errs.outOfRangeIds, ['bp1']);
    assert.deepEqual(errs.duplicateLabels, ['md']);
    assert.deepEqual(errs.duplicateWidths, [768]);
  });

  it('sorts and deduplicates custom breakpoints while always preserving base 0px', () => {
    const custom = getFrameworkTiers('custom', [
      { id: 'a', label: 'wide', minWidth: 1400 },
      { id: 'b', label: 'tablet', minWidth: 700 },
      { id: 'c', label: 'dup', minWidth: 700 },
      { id: 'd', label: 'invalid', minWidth: 100 },
    ]);
    assert.deepEqual(
      custom.map((t) => [t.label, t.minWidth]),
      [
        ['base', 0],
        ['tablet', 700],
        ['wide', 1400],
      ],
    );

    const scale = computeScaleSummary(custom);
    assert.deepEqual(scale, { minThreshold: 0, maxThreshold: 1400, totalTiers: 3 });
  });

  it('reflows all four templates predictably across phone, tablet, and desktop widths', () => {
    // Catalog: 1 -> 2 -> 3 -> 4 columns
    assert.equal(getTemplateLayout('catalog', 390).columns, 1);
    assert.equal(getTemplateLayout('catalog', 640).columns, 2);
    assert.equal(getTemplateLayout('catalog', 1024).columns, 3);
    assert.equal(getTemplateLayout('catalog', 1440).columns, 4);

    // Pricing: 1 -> 2 -> 3 columns
    assert.equal(getTemplateLayout('pricing', 375).columns, 1);
    assert.equal(getTemplateLayout('pricing', 768).columns, 2);
    assert.equal(getTemplateLayout('pricing', 1280).columns, 3);

    // Editorial: TOC inline only at >= 1024px
    assert.equal(getTemplateLayout('editorial', 768).sidebarMode, 'hidden');
    assert.equal(getTemplateLayout('editorial', 1024).sidebarMode, 'inline');

    // Dashboard: hidden -> collapsed -> inline sidebar
    assert.equal(getTemplateLayout('dashboard', 390).sidebarMode, 'hidden');
    assert.equal(getTemplateLayout('dashboard', 768).sidebarMode, 'collapsed');
    assert.equal(getTemplateLayout('dashboard', 1024).sidebarMode, 'inline');
  });

  it('generates valid CSS @media, @container, and Tailwind v4 snippets', () => {
    const twTiers = getFrameworkTiers('tailwind');
    const media = generateSnippet('media', 'tailwind', 1024, twTiers, 'catalog');
    assert.ok(media.includes('@media (min-width: 1024px) and (max-width: 1279px)'));
    assert.ok(media.includes('grid-template-columns: repeat(3, minmax(0, 1fr));'));

    const container = generateSnippet('container', 'tailwind', 1024, twTiers, 'catalog');
    assert.ok(container.includes('container-type: inline-size;'));
    assert.ok(container.includes('@container layout (min-width: 1024px)'));

    const bsTiers = getFrameworkTiers('bootstrap');
    const tailwindCustom = generateSnippet('tailwind', 'bootstrap', 1200, bsTiers, 'pricing');
    assert.ok(tailwindCustom.includes('@theme {'));
    assert.ok(tailwindCustom.includes('--breakpoint-xl: 75rem; /* 1200px */'));
  });

  it('computes ruler coordinates and fit zoom scale cleanly', () => {
    assert.equal(computeRulerPercent(0), 0);
    assert.equal(computeRulerPercent(960), 50);
    assert.equal(computeRulerPercent(2000), 100);
    assert.equal(rulerPositionToWidth(0), 280);
    assert.equal(rulerPositionToWidth(0.5), 960);
    assert.equal(rulerPositionToWidth(1), 1920);

    assert.equal(computeFitScale(1024, 512, 'fit'), 0.5);
    assert.equal(computeFitScale(500, 1000, 'fit'), 1);
    assert.equal(computeFitScale(1920, 500, 'actual'), 1);
    assert.equal(computeFitScale(2000, 100, 'fit'), 0.15);
  });
});
