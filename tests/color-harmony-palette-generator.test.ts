import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DARK_RGB,
  HARMONY_RULES,
  STARTER_PRESETS,
  WHITE_RGB,
  applyPreset,
  assignUiRoles,
  buildContrastMatrix,
  buildWheelSegments,
  contrastRatio,
  createDefaultConfig,
  exportCss,
  exportJson,
  exportScss,
  exportSvgCard,
  exportTailwindV4,
  formatOklch,
  generatePalette,
  getRuleOffsets,
  hexToRgb,
  hslToRgb,
  isValidHex,
  nextPrng,
  normalizeHex,
  oklchToRgb,
  randomizeUnlockedConfig,
  rateContrast,
  rgbToHex,
  rgbToHsl,
  rgbToOklch,
  simulateCvd,
} from '../src/apps/color-harmony-palette-generator/harmony.ts';

test('hex normalization and validation', () => {
  assert.equal(normalizeHex('#0F766E'), '#0f766e');
  assert.equal(normalizeHex('  fff '), '#ffffff');
  assert.equal(normalizeHex('abc'), '#aabbcc');
  assert.equal(isValidHex('#0f766e'), true);
  assert.equal(isValidHex('#12345'), false);
  assert.equal(isValidHex('not-a-color'), false);
  assert.throws(() => hexToRgb('xyz'));
  assert.throws(() => generatePalette({ ...createDefaultConfig(), baseHex: '#zzzzzz' }));
});

test('sRGB <-> HSL and OKLCH round-trip fidelity', () => {
  const samples = ['#0f766e', '#c25e3e', '#3f46a8', '#ffffff', '#000000', '#e9c46a'];
  for (const hex of samples) {
    const rgb = hexToRgb(hex);
    const hsl = rgbToHsl(rgb);
    const fromHsl = hslToRgb(hsl);
    assert.ok(Math.abs(fromHsl.r - rgb.r) <= 2, `HSL R drift for ${hex}`);
    assert.ok(Math.abs(fromHsl.g - rgb.g) <= 2, `HSL G drift for ${hex}`);
    assert.ok(Math.abs(fromHsl.b - rgb.b) <= 2, `HSL B drift for ${hex}`);

    const oklch = rgbToOklch(rgb);
    const fromOklch = oklchToRgb(oklch);
    assert.ok(Math.abs(fromOklch.rgb.r - rgb.r) <= 2, `OKLCH R drift for ${hex}`);
    assert.ok(Math.abs(fromOklch.rgb.g - rgb.g) <= 2, `OKLCH G drift for ${hex}`);
    assert.ok(Math.abs(fromOklch.rgb.b - rgb.b) <= 2, `OKLCH B drift for ${hex}`);
  }
});

test('out-of-gamut OKLCH chroma clamps cleanly into sRGB bounds', () => {
  const res = oklchToRgb({ l: 0.72, c: 0.45, h: 145 });
  assert.equal(res.clamped, true);
  assert.ok(res.rgb.r >= 0 && res.rgb.r <= 255);
  assert.ok(res.rgb.g >= 0 && res.rgb.g <= 255);
  assert.ok(res.rgb.b >= 0 && res.rgb.b <= 255);
});

test('worked example: Ocean Teal (#0f766e) triadic OKLCH exact numbers', () => {
  const cfg = createDefaultConfig();
  assert.equal(cfg.baseHex, '#0f766e');
  assert.equal(cfg.rule, 'triadic');
  assert.equal(cfg.model, 'oklch');

  const swatches = generatePalette(cfg);
  assert.equal(swatches.length, 3);

  assert.equal(swatches[0].hex, '#0f766e');
  assert.equal(formatOklch(swatches[0].oklch), 'oklch(0.511 0.086 186.4)');
  assert.equal(swatches[0].wcagWhite.ratio, 5.47);
  assert.equal(swatches[0].wcagWhite.level, 'AA');
  assert.equal(swatches[0].wcagDark.ratio, 3.26);
  assert.equal(swatches[0].bestInk, 'white');

  assert.equal(swatches[1].hex, '#73598d');
  assert.equal(formatOklch(swatches[1].oklch), 'oklch(0.511 0.085 306.6)');
  assert.equal(swatches[1].wcagWhite.ratio, 5.93);
  assert.equal(swatches[1].wcagWhite.level, 'AA');
  assert.equal(swatches[1].wcagDark.ratio, 3.01);

  assert.equal(swatches[2].hex, '#875c2b');
  assert.equal(formatOklch(swatches[2].oklch), 'oklch(0.511 0.086 67.2)');
  assert.equal(swatches[2].wcagWhite.ratio, 5.84);
  assert.equal(swatches[2].wcagWhite.level, 'AA');
  assert.equal(swatches[2].wcagDark.ratio, 3.06);

  const svg = exportSvgCard(swatches, cfg.rule, cfg.model);
  assert.equal(svg.length, 3116);
});

test('all 7 harmony rules return exact angles, counts, and clamped spread', () => {
  assert.deepEqual(getRuleOffsets('complementary', 30), [0, 180]);
  assert.deepEqual(getRuleOffsets('analogous', 25), [-25, 0, 25]);
  assert.deepEqual(getRuleOffsets('analogous', 5), [-15, 0, 15]);
  assert.deepEqual(getRuleOffsets('analogous', 90), [-60, 0, 60]);
  assert.deepEqual(getRuleOffsets('triadic', 30), [0, 120, 240]);
  assert.deepEqual(getRuleOffsets('split-complementary', 30), [0, 150, 210]);
  assert.deepEqual(getRuleOffsets('tetradic', 30), [0, 60, 180, 240]);
  assert.deepEqual(getRuleOffsets('square', 30), [0, 90, 180, 270]);
  assert.deepEqual(getRuleOffsets('monochromatic', 30), [0, 0, 0, 0, 0]);

  const base = createDefaultConfig();
  for (const rule of HARMONY_RULES) {
    for (const model of ['oklch', 'hsl'] as const) {
      const sw = generatePalette({ ...base, rule, model });
      assert.ok(sw.length >= 2 && sw.length <= 5);
      for (const s of sw) {
        assert.equal(s.ramp.length, 5);
        // Ramp steps should descend strictly in perceptual lightness from 100 to 900
        assert.ok(s.ramp[0].oklch.l > s.ramp[4].oklch.l);
      }
    }
  }
});

test('locking swatches preserves locked color across base hue changes', () => {
  const cfg = createDefaultConfig();
  const initial = generatePalette(cfg);
  const lockedPrev = initial.map((sw, idx) => (idx === 1 ? { ...sw, locked: true } : sw));
  const updated = generatePalette({ ...cfg, baseHex: '#c25e3e' }, lockedPrev);
  assert.equal(updated[0].hex, '#c25e3e');
  assert.equal(updated[1].hex, initial[1].hex);
  assert.equal(updated[1].locked, true);
});

test('deterministic PRNG randomization is reproducible and advances seed', () => {
  const r1 = nextPrng(42);
  const r2 = nextPrng(42);
  assert.equal(r1.value, r2.value);
  assert.notEqual(r1.nextSeed, 42);

  const cfg = createDefaultConfig();
  const nextA = randomizeUnlockedConfig(cfg);
  const nextB = randomizeUnlockedConfig(cfg);
  assert.equal(nextA.baseHex, nextB.baseHex);
  assert.equal(nextA.seed, nextB.seed);
  assert.notEqual(nextA.baseHex, cfg.baseHex);
});

test('WCAG 2.1 contrast math and pairwise matrix symmetry', () => {
  assert.equal(contrastRatio(WHITE_RGB, WHITE_RGB), 1);
  assert.equal(contrastRatio(WHITE_RGB, { r: 0, g: 0, b: 0 }), 21);
  assert.equal(rateContrast(WHITE_RGB, DARK_RGB).level, 'AAA');

  const sw = generatePalette(createDefaultConfig());
  const matrix = buildContrastMatrix(sw);
  assert.equal(matrix.length, sw.length);
  assert.equal(matrix[0].vsSiblings[1].rating.ratio, matrix[1].vsSiblings[0].rating.ratio);
  assert.equal(matrix[0].vsSiblings[0].rating.ratio, 1);
});

test('CVD simulation profiles behave physically', () => {
  const red = hexToRgb('#d9381e');
  assert.deepEqual(simulateCvd(red, 'normal'), red);

  const achroma = simulateCvd(red, 'achromatopsia');
  assert.equal(achroma.r, achroma.g);
  assert.equal(achroma.g, achroma.b);

  const protan = simulateCvd(red, 'protanopia');
  const deutan = simulateCvd(red, 'deuteranopia');
  const tritan = simulateCvd(red, 'tritanopia');
  assert.notEqual(rgbToHex(protan), '#d9381e');
  assert.notEqual(rgbToHex(deutan), '#d9381e');
  assert.notEqual(rgbToHex(tritan), '#d9381e');
});

test('60-30-10 UI role assignment and wheel segments', () => {
  const sw = generatePalette(createDefaultConfig());
  const roles = assignUiRoles(sw);
  assert.equal(roles.dominantBg, sw[0].ramp[0].hex);
  assert.equal(roles.secondaryBg, sw[1].hex);
  assert.equal(roles.accentBg, sw[2].hex);
  assert.ok(contrastRatio(hexToRgb(roles.dominantText), hexToRgb(roles.dominantBg)) >= 7);

  const segs = buildWheelSegments('oklch', 0.6, 0.14, 70, 50, 72);
  assert.equal(segs.length, 72);
  assert.match(segs[0].hex, /^#[0-9a-f]{6}$/);
});

test('all exporters and starter presets produce clean valid output', () => {
  const cfg = createDefaultConfig();
  const sw = generatePalette(cfg);

  const css = exportCss(sw, cfg.rule, cfg.model);
  assert.match(css, /:root \{/);
  assert.match(css, /--harmony-1-500:/);

  const tw = exportTailwindV4(sw, cfg.rule, cfg.model);
  assert.match(tw, /@theme \{/);
  assert.match(tw, /--color-harmony-1-500:/);

  const jsonRaw = exportJson(sw, cfg.rule, cfg.model, cfg.spread);
  const parsed = JSON.parse(jsonRaw);
  assert.equal(parsed.rule, 'triadic');
  assert.equal(parsed.swatches.length, 3);

  const scss = exportScss(sw, cfg.rule, cfg.model);
  assert.match(scss, /\$harmony-1:/);
  assert.match(scss, /\$harmony-palette:/);

  const svg = exportSvgCard(sw, cfg.rule, cfg.model);
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.endsWith('</svg>'));
  assert.ok(svg.includes('#0F766E'));

  for (const preset of STARTER_PRESETS) {
    const pCfg = applyPreset(preset);
    const pSw = generatePalette(pCfg);
    assert.ok(pSw.length >= 2);
  }
});
