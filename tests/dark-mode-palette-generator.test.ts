import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BRAND_PRESETS,
  DEFAULT_BRAND_COLORS,
  DEFAULT_OPTIONS,
  STRATEGIES,
  TARGETS,
  buildExportOutput,
  colorsMatch,
  contrastRatio,
  exportCssVariables,
  exportDesignTokensJson,
  exportTailwindTheme,
  formatOklchCss,
  generateDarkPalette,
  hexToOklch,
  normalizeHex,
  oklchToHex,
  parseHexColor,
  relativeLuminance,
  rgbToOklch,
  tuneColorForContrast,
  wcagGrade,
} from '../src/apps/dark-mode-palette-generator/palette.ts';

describe('hex parsing & normalization', () => {
  it('accepts #RGB, #RRGGBB, and bare hex values', () => {
    const shortRes = normalizeHex('#F0A');
    if (!shortRes.ok) assert.fail(shortRes.error);
    assert.equal(shortRes.value, '#ff00aa');

    const bareRes = normalizeHex('  4338CA ');
    if (!bareRes.ok) assert.fail(bareRes.error);
    assert.equal(bareRes.value, '#4338ca');

    const parsed = parseHexColor('#0f80ff');
    if (!parsed.ok) assert.fail(parsed.error);
    assert.equal(parsed.value.r, 15 / 255);
    assert.equal(parsed.value.g, 128 / 255);
    assert.equal(parsed.value.b, 1);
  });

  it('rejects malformed hex inputs', () => {
    const invalidInputs = ['', '#', '#12', '#1234', '#12345', '#1234567', '#zzzzzz', 'indigo'];
    for (const raw of invalidInputs) {
      const res = normalizeHex(raw);
      assert.equal(res.ok, false, `Expected ${JSON.stringify(raw)} to fail`);
      if (!res.ok) assert.equal(res.error, 'INVALID_HEX');
    }
  });
});

describe('sRGB <-> OKLCH color science', () => {
  it('round-trips sRGB hex colors through OKLCH with <= 1/255 channel drift', () => {
    const samples = [
      '#000000',
      '#ffffff',
      '#808080',
      '#4338ca',
      '#0f766e',
      '#d97706',
      '#047857',
      '#c2410c',
      '#e11d48',
      '#0e7490',
    ];
    for (const hex of samples) {
      const lchRes = hexToOklch(hex);
      if (!lchRes.ok) assert.fail(lchRes.error);
      const back = oklchToHex(lchRes.value);
      const orig = parseHexColor(hex);
      const round = parseHexColor(back);
      if (!orig.ok) assert.fail(orig.error);
      if (!round.ok) assert.fail(round.error);
      assert.ok(Math.abs(orig.value.r - round.value.r) <= 1.5 / 255, `r drift for ${hex}: ${back}`);
      assert.ok(Math.abs(orig.value.g - round.value.g) <= 1.5 / 255, `g drift for ${hex}: ${back}`);
      assert.ok(Math.abs(orig.value.b - round.value.b) <= 1.5 / 255, `b drift for ${hex}: ${back}`);
    }
  });

  it('produces sane OKLCH values for pure white, black, and brand indigo', () => {
    const white = rgbToOklch({ r: 1, g: 1, b: 1 });
    assert.ok(Math.abs(white.l - 1) < 1e-4);
    assert.ok(white.c < 1e-4);

    const black = rgbToOklch({ r: 0, g: 0, b: 0 });
    assert.ok(Math.abs(black.l) < 1e-4);
    assert.ok(black.c < 1e-4);

    const indigo = hexToOklch('#4338ca');
    if (!indigo.ok) assert.fail(indigo.error);
    assert.ok(indigo.value.l > 0.35 && indigo.value.l < 0.55);
    assert.ok(indigo.value.c > 0.15);
    assert.ok(indigo.value.h > 260 && indigo.value.h < 290);
    assert.match(formatOklchCss(indigo.value), /^oklch\(\d+\.\d% \d+\.\d{3} \d+\.\d\)$/);
  });
});

describe('WCAG 2.1 contrast & luminance', () => {
  it('computes exact 21:1 contrast for black vs white and 1:1 for identical colors', () => {
    const bw = contrastRatio('#000000', '#ffffff');
    if (!bw.ok) assert.fail(bw.error);
    assert.ok(Math.abs(bw.value - 21) < 1e-9);
    assert.equal(wcagGrade(bw.value), 'AAA');

    const wb = contrastRatio('#ffffff', '#000000');
    if (!wb.ok) assert.fail(wb.error);
    assert.ok(Math.abs(wb.value - 21) < 1e-9);

    const same = contrastRatio('#4338ca', '#4338ca');
    if (!same.ok) assert.fail(same.error);
    assert.equal(same.value, 1);
    assert.equal(wcagGrade(same.value), 'FAIL');
  });

  it('classifies WCAG grade boundaries accurately', () => {
    assert.equal(wcagGrade(7.0), 'AAA');
    assert.equal(wcagGrade(6.99), 'AA');
    assert.equal(wcagGrade(4.5), 'AA');
    assert.equal(wcagGrade(4.49), 'AA-large');
    assert.equal(wcagGrade(3.0), 'AA-large');
    assert.equal(wcagGrade(2.99), 'FAIL');
  });

  it('auto-tunes low-contrast foreground to reach AA and AAA targets', () => {
    const darkBg = '#111317';
    const rawPrimary = hexToOklch('#4338ca');
    if (!rawPrimary.ok) assert.fail(rawPrimary.error);

    const tunedAA = tuneColorForContrast(rawPrimary.value, darkBg, 4.5, 'lighter');
    assert.ok(tunedAA.ratio >= 4.5, `Expected AA >= 4.5, got ${tunedAA.ratio}`);

    const tunedAAA = tuneColorForContrast(rawPrimary.value, darkBg, 7.0, 'lighter');
    assert.ok(tunedAAA.ratio >= 7.0, `Expected AAA >= 7.0, got ${tunedAAA.ratio}`);
  });
});

describe('dark mode palette generation guarantees', () => {
  it('verifies the worked example (Editorial Indigo, Brand-Tinted Slate, AA 4.5:1)', () => {
    const res = generateDarkPalette(DEFAULT_BRAND_COLORS, DEFAULT_OPTIONS);
    if (!res.ok) assert.fail(res.error);
    const p = res.value;
    assert.equal(p.strategy, 'brand-slate');
    assert.equal(p.target, 'aa');
    assert.equal(p.targetRatio, 4.5);
    assert.equal(p.allPassed, true);
    assert.ok(p.minRatio >= 4.5);
    assert.ok(p.brandOklchShift.primaryDark.l > p.brandOklchShift.primaryLight.l);
    assert.ok(p.brandOklchShift.primaryDark.c <= p.brandOklchShift.primaryLight.c + 1e-4);

    // Log-free explicit check that key outputs are valid 7-char hex
    for (const step of p.surfaces) {
      assert.match(step.hex, /^#[0-9a-f]{6}$/);
    }
    const primaryContrast = contrastRatio(p.dark.primary, p.dark.surface1);
    if (!primaryContrast.ok) assert.fail(primaryContrast.error);
    assert.ok(primaryContrast.value >= 4.5);
  });

  it('guarantees ALL contrast checks pass across all 4 presets x 4 strategies x AA/AAA', () => {
    for (const preset of BRAND_PRESETS) {
      for (const strategy of STRATEGIES) {
        for (const target of TARGETS) {
          const res = generateDarkPalette(preset.colors, {
            strategy,
            target,
            chromaRetention: 0.78,
            elevationScale: 1.0,
          });
          if (!res.ok) assert.fail(`${preset.id}/${strategy}/${target}: ${res.error}`);
          const p = res.value;
          const expectedMin = target === 'aaa' ? 7 : 4.5;
          assert.equal(
            p.allPassed,
            true,
            `Failed contrast checks for ${preset.id}/${strategy}/${target}: min=${p.minRatio.toFixed(2)}`,
          );
          for (const check of p.checks) {
            assert.ok(
              check.ratio >= expectedMin,
              `${preset.id}/${strategy}/${target} check ${check.id}: ${check.ratio.toFixed(2)} < ${expectedMin}`,
            );
          }
        }
      }
    }
  });

  it('maintains strict surface luminance monotonicity (surface0 < ... < surface4)', () => {
    const scales = [0.6, 1.0, 1.5];
    for (const strategy of STRATEGIES) {
      for (const elevationScale of scales) {
        const res = generateDarkPalette(DEFAULT_BRAND_COLORS, {
          strategy,
          target: 'aa',
          chromaRetention: 0.75,
          elevationScale,
        });
        if (!res.ok) assert.fail(res.error);
        const s = res.value.surfaces;
        assert.equal(s.length, 5);
        for (let i = 1; i < s.length; i++) {
          const prev = s[i - 1];
          const curr = s[i];
          if (!prev || !curr) assert.fail('Missing surface step');
          assert.ok(
            curr.luminance > prev.luminance,
            `${strategy} scale=${elevationScale}: surface${i} (${curr.hex}) not brighter than surface${i - 1} (${prev.hex})`,
          );
        }
      }
    }
  });

  it('differentiates the four dark theme strategies authentically', () => {
    const oled = generateDarkPalette(DEFAULT_BRAND_COLORS, {
      strategy: 'oled',
      target: 'aa',
      chromaRetention: 0.78,
      elevationScale: 1,
    });
    const charcoal = generateDarkPalette(DEFAULT_BRAND_COLORS, {
      strategy: 'charcoal',
      target: 'aa',
      chromaRetention: 0.78,
      elevationScale: 1,
    });
    const brandSlate = generateDarkPalette(DEFAULT_BRAND_COLORS, {
      strategy: 'brand-slate',
      target: 'aa',
      chromaRetention: 0.78,
      elevationScale: 1,
    });
    const sepia = generateDarkPalette(DEFAULT_BRAND_COLORS, {
      strategy: 'sepia',
      target: 'aa',
      chromaRetention: 0.78,
      elevationScale: 1,
    });
    if (!oled.ok) assert.fail(oled.error);
    if (!charcoal.ok) assert.fail(charcoal.error);
    if (!brandSlate.ok) assert.fail(brandSlate.error);
    if (!sepia.ok) assert.fail(sepia.error);

    assert.equal(oled.value.dark.surface0, '#050608');
    const oledLum = relativeLuminance(oled.value.dark.surface0);
    const charLum = relativeLuminance(charcoal.value.dark.surface0);
    if (!oledLum.ok) assert.fail(oledLum.error);
    if (!charLum.ok) assert.fail(charLum.error);
    assert.ok(oledLum.value < charLum.value);

    // Brand-slate surface1 should carry higher chroma than neutral charcoal
    const slateC = brandSlate.value.surfaces[1]?.oklch.c ?? 0;
    const charC = charcoal.value.surfaces[1]?.oklch.c ?? 0;
    assert.ok(slateC > charC, `Expected brand-slate chroma ${slateC} > charcoal ${charC}`);

    // Sepia surface1 should sit in the warm amber hue band (50-90 deg)
    const sepiaH = sepia.value.surfaces[1]?.oklch.h ?? 0;
    assert.ok(sepiaH >= 50 && sepiaH <= 90, `Expected sepia hue in [50,90], got ${sepiaH}`);
  });

  it('handles extreme pure neon brand colors without failing contrast checks', () => {
    const neonColors = {
      primary: '#ff0000',
      secondary: '#00ff00',
      accent: '#0000ff',
      background: '#ffffff',
      surface: '#f8fafc',
      text: '#000000',
    };
    const res = generateDarkPalette(neonColors, {
      strategy: 'brand-slate',
      target: 'aaa',
      chromaRetention: 0.9,
      elevationScale: 1,
    });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.allPassed, true);
    assert.ok(res.value.minRatio >= 7.0);
  });

  it('validates error paths cleanly', () => {
    const badHex = generateDarkPalette({ ...DEFAULT_BRAND_COLORS, primary: 'not-a-color' }, DEFAULT_OPTIONS);
    assert.equal(badHex.ok, false);
    if (!badHex.ok) assert.equal(badHex.error, 'INVALID_HEX');

    const badChroma = generateDarkPalette(DEFAULT_BRAND_COLORS, {
      ...DEFAULT_OPTIONS,
      chromaRetention: 2.5,
    });
    assert.equal(badChroma.ok, false);
    if (!badChroma.ok) assert.equal(badChroma.error, 'CHROMA_OUT_OF_RANGE');

    const badElev = generateDarkPalette(DEFAULT_BRAND_COLORS, {
      ...DEFAULT_OPTIONS,
      elevationScale: 0.1,
    });
    assert.equal(badElev.ok, false);
    if (!badElev.ok) assert.equal(badElev.error, 'ELEVATION_OUT_OF_RANGE');
  });

  it('matches brand colors case-insensitively', () => {
    assert.equal(
      colorsMatch(DEFAULT_BRAND_COLORS, {
        ...DEFAULT_BRAND_COLORS,
        primary: '#4338CA',
        surface: '#FFF',
      }),
      true,
    );
    assert.equal(
      colorsMatch(DEFAULT_BRAND_COLORS, {
        ...DEFAULT_BRAND_COLORS,
        primary: '#000000',
      }),
      false,
    );
  });
});

describe('code exporters', () => {
  it('generates valid CSS variables, Tailwind @theme, and W3C Design Tokens JSON', () => {
    const res = generateDarkPalette(DEFAULT_BRAND_COLORS, DEFAULT_OPTIONS);
    if (!res.ok) assert.fail(res.error);
    const p = res.value;

    const css = exportCssVariables(p, 'both');
    assert.ok(css.includes(':root {'));
    assert.ok(css.includes('[data-theme="dark"] {'));
    assert.ok(css.includes('@media (prefers-color-scheme: dark)'));
    assert.ok(css.includes(`--surface-0: ${p.dark.surface0};`));
    assert.ok(css.includes(`--brand-primary: ${p.dark.primary};`));
    assert.equal(buildExportOutput('css', p), css);

    const tw = exportTailwindTheme(p);
    assert.ok(tw.includes('@theme {'));
    assert.ok(tw.includes(`--color-surface-0: ${p.dark.surface0};`));
    assert.ok(tw.includes(`--color-brand-primary: ${p.dark.primary};`));
    assert.equal(buildExportOutput('tailwind', p), tw);

    const jsonStr = exportDesignTokensJson(p);
    const parsed = JSON.parse(jsonStr);
    assert.equal(parsed.$meta.strategy, 'brand-slate');
    assert.equal(parsed.$meta.wcagTarget, 'AA');
    assert.equal(parsed.$meta.allContrastChecksPassed, true);
    assert.equal(parsed.dark.surface['0'].$value, p.dark.surface0);
    assert.equal(parsed.dark.brand.primary.$value, p.dark.primary);
    assert.equal(parsed.dark.semantic.success.$value, p.dark.success);
    assert.equal(buildExportOutput('json', p), jsonStr);
  });
});
