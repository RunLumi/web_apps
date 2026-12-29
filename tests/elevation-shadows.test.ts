import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DARK_HIGHLIGHT_CSS,
  DEFAULT_OPTIONS,
  ELEVATION_SYSTEMS,
  SYSTEM_IDS,
  clampOpacity,
  exportCssVariables,
  exportDesignTokensJson,
  exportScale,
  exportTailwindV4Theme,
  formatBoxShadowRule,
  formatLevelValue,
  formatMultiplier,
  getExportFileName,
  hexToRgb,
  isValidHexColor,
  normalizeHex,
} from '../src/apps/elevation-shadows/shadows.ts';

describe('elevation-shadows scales', () => {
  it('includes all four curated design systems with expected levels', () => {
    assert.deepEqual(SYSTEM_IDS, ['material', 'ios', 'tailwind', 'minimal']);
    assert.deepEqual(
      ELEVATION_SYSTEMS.material.levels.map((l) => l.token),
      ['0', '1', '2', '3', '4', '6', '8', '12', '16', '24'],
    );
    assert.deepEqual(
      ELEVATION_SYSTEMS.ios.levels.map((l) => l.token),
      ['0', '1', '2', '3', '4', '5'],
    );
    assert.deepEqual(
      ELEVATION_SYSTEMS.tailwind.levels.map((l) => l.token),
      ['none', '2xs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl'],
    );
    assert.deepEqual(
      ELEVATION_SYSTEMS.minimal.levels.map((l) => l.token),
      ['0', '1', '2', '3', '4', '5'],
    );
  });

  it('matches the worked example in locales (Material 4, #0f172a, 1.5x)', () => {
    const level4 = ELEVATION_SYSTEMS.material.levels.find((l) => l.token === '4');
    assert.ok(level4);
    const rule = formatBoxShadowRule(level4, {
      tint: '#0f172a',
      opacity: 1.5,
      darkHighlight: false,
    });
    assert.equal(
      rule,
      'box-shadow: 0 2px 4px -1px rgba(15, 23, 42, 0.3), 0 4px 5px 0 rgba(15, 23, 42, 0.21), 0 1px 10px 0 rgba(15, 23, 42, 0.18);',
    );
  });
});

describe('tint color and opacity handling', () => {
  it('validates, normalizes, and parses 3- and 6-digit hex colors', () => {
    assert.equal(isValidHexColor('#0f172a'), true);
    assert.equal(isValidHexColor('0F172A'), true);
    assert.equal(isValidHexColor('#abc'), true);
    assert.equal(isValidHexColor('#12345'), false);
    assert.equal(isValidHexColor('not-a-color'), false);

    assert.equal(normalizeHex('#ABC'), '#aabbcc');
    assert.deepEqual(hexToRgb('#0f172a'), { r: 15, g: 23, b: 42 });
    assert.deepEqual(hexToRgb('#1e1b4b'), { r: 30, g: 27, b: 75 });
    assert.equal(hexToRgb('invalid'), null);
  });

  it('replaces shadow tint RGB while preserving original alpha values', () => {
    const twMd = ELEVATION_SYSTEMS.tailwind.levels.find((l) => l.token === 'md');
    assert.ok(twMd);
    const black = formatLevelValue(twMd, { tint: '#000000', opacity: 1, darkHighlight: false });
    const indigo = formatLevelValue(twMd, { tint: '#1e1b4b', opacity: 1, darkHighlight: false });

    assert.equal(
      black,
      '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)',
    );
    assert.equal(
      indigo,
      '0 4px 6px -1px rgba(30, 27, 75, 0.1), 0 2px 4px -2px rgba(30, 27, 75, 0.1)',
    );
  });

  it('falls back safely to pure black for invalid tint input', () => {
    const min1 = ELEVATION_SYSTEMS.minimal.levels.find((l) => l.token === '1');
    assert.ok(min1);
    assert.equal(
      formatLevelValue(min1, { tint: 'zzz', opacity: 1, darkHighlight: false }),
      '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    );
  });

  it('clamps opacity multiplier to [0.5, 2.0] and handles non-finite inputs', () => {
    assert.equal(clampOpacity(0.1), 0.5);
    assert.equal(clampOpacity(0.5), 0.5);
    assert.equal(clampOpacity(1.25), 1.25);
    assert.equal(clampOpacity(2.0), 2.0);
    assert.equal(clampOpacity(5.0), 2.0);
    assert.equal(clampOpacity(Number.NaN), 1);
    assert.equal(clampOpacity(Number.POSITIVE_INFINITY), 1);

    const ios3 = ELEVATION_SYSTEMS.ios.levels.find((l) => l.token === '3');
    assert.ok(ios3);
    assert.equal(
      formatLevelValue(ios3, { tint: '#000000', opacity: 0.1, darkHighlight: false }),
      '0 6px 16px -2px rgba(0, 0, 0, 0.04), 0 2px 6px -1px rgba(0, 0, 0, 0.025)',
    );
    assert.equal(
      formatLevelValue(ios3, { tint: '#000000', opacity: 3.5, darkHighlight: false }),
      '0 6px 16px -2px rgba(0, 0, 0, 0.16), 0 2px 6px -1px rgba(0, 0, 0, 0.1)',
    );
  });
});

describe('opacity multiplier readout', () => {
  it('uses the decimal convention of the page language, within the slider bounds', () => {
    assert.equal(formatMultiplier(1.5, 'en'), '1.5');
    assert.equal(formatMultiplier(1.5, 'fr'), '1,5');
    assert.equal(formatMultiplier(1.05, 'pt-br'), '1,05');
    assert.equal(formatMultiplier(2, 'it'), '2');
    assert.equal(formatMultiplier(9, 'de'), '2');
    assert.equal(formatMultiplier(Number.NaN, 'de'), '1');
  });
});

describe('dark-mode inset highlight toggle', () => {
  it('appends inset highlight to non-zero levels without tinting white highlight', () => {
    const level2 = ELEVATION_SYSTEMS.ios.levels.find((l) => l.token === '2');
    assert.ok(level2);
    const val = formatLevelValue(level2, {
      tint: '#1e1b4b',
      opacity: 1,
      darkHighlight: true,
    });
    assert.equal(
      val,
      `0 2px 6px 0 rgba(30, 27, 75, 0.06), 0 1px 2px 0 rgba(30, 27, 75, 0.04), ${DARK_HIGHLIGHT_CSS}`,
    );
  });

  it('keeps flat zero/none level as none even when darkHighlight is enabled', () => {
    const mat0 = ELEVATION_SYSTEMS.material.levels[0];
    const twNone = ELEVATION_SYSTEMS.tailwind.levels[0];
    assert.equal(
      formatLevelValue(mat0, { ...DEFAULT_OPTIONS, darkHighlight: true }),
      'none',
    );
    assert.equal(
      formatLevelValue(twNone, { ...DEFAULT_OPTIONS, darkHighlight: true }),
      'none',
    );
  });
});

describe('scale exporters', () => {
  it('exports valid CSS custom properties block', () => {
    const css = exportCssVariables('material', DEFAULT_OPTIONS);
    assert.ok(css.startsWith(':root {'));
    assert.ok(css.endsWith('}'));
    assert.ok(css.includes('--shadow-material-0: none;'));
    assert.ok(css.includes('--shadow-material-24:'));
  });

  it('exports valid Tailwind v4 @theme shadow tokens', () => {
    const tw = exportTailwindV4Theme('tailwind', {
      tint: '#0f172a',
      opacity: 1,
      darkHighlight: true,
    });
    assert.ok(tw.startsWith('@theme {'));
    assert.ok(tw.endsWith('}'));
    assert.ok(tw.includes('--shadow-none: none;'));
    assert.ok(tw.includes('--shadow-2xs:'));
    assert.ok(tw.includes('--shadow-2xl:'));
    assert.ok(tw.includes(DARK_HIGHLIGHT_CSS));
  });

  it('exports parseable design tokens JSON with options and layers', () => {
    const raw = exportDesignTokensJson('minimal', {
      tint: '#1e1b4b',
      opacity: 1.5,
      darkHighlight: true,
    });
    const parsed = JSON.parse(raw);
    assert.equal(parsed.system, 'minimal');
    assert.deepEqual(parsed.options, {
      tint: '#1e1b4b',
      opacityMultiplier: 1.5,
      darkModeHighlight: true,
    });
    assert.equal(parsed.shadow['0'].$type, 'shadow');
    assert.equal(parsed.shadow['0'].$value, 'none');
    assert.deepEqual(parsed.shadow['0'].layers, []);
    assert.equal(parsed.shadow['5'].$type, 'shadow');
    assert.equal(parsed.shadow['5'].layers.length, 3);
    assert.equal(parsed.shadow['5'].layers[2], DARK_HIGHLIGHT_CSS);
  });

  it('dispatches exportScale and returns proper filenames', () => {
    assert.equal(
      exportScale('ios', 'css', DEFAULT_OPTIONS),
      exportCssVariables('ios', DEFAULT_OPTIONS),
    );
    assert.equal(
      exportScale('ios', 'tailwind', DEFAULT_OPTIONS),
      exportTailwindV4Theme('ios', DEFAULT_OPTIONS),
    );
    assert.equal(
      exportScale('ios', 'json', DEFAULT_OPTIONS),
      exportDesignTokensJson('ios', DEFAULT_OPTIONS),
    );

    assert.deepEqual(getExportFileName('material', 'css'), {
      name: 'elevation-material.css',
      type: 'text/css',
    });
    assert.deepEqual(getExportFileName('tailwind', 'tailwind'), {
      name: 'elevation-tailwind-tailwind.css',
      type: 'text/css',
    });
    assert.deepEqual(getExportFileName('ios', 'json'), {
      name: 'elevation-ios-tokens.json',
      type: 'application/json',
    });
  });
});
