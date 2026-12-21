import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOUNDS,
  GRADIENT_PRESETS,
  addStopAt,
  applyPreset,
  auditGradientContrast,
  buildGradientValue,
  buildLightnessCurves,
  buildResampledCssGradient,
  contrastRatio,
  createDefaultConfig,
  distributeStops,
  duplicateStop,
  generateCssExport,
  generateSvgExport,
  generateTailwindExport,
  hexToRgb,
  hslToRgb,
  interpolateColor,
  isValidHex,
  labToRgb,
  normalizeHex,
  oklabToOklch,
  oklabToRgb,
  oklchToOklab,
  relativeLuminance,
  removeStop,
  reverseStops,
  rgbToHex,
  rgbToHsl,
  rgbToLab,
  rgbToOklab,
  sampleGradientAt,
  sortStops,
  validateConfig,
} from '../src/apps/css-gradient-builder/gradient.ts';

test('hex validation and normalization', () => {
  assert.equal(isValidHex('#fff'), true);
  assert.equal(isValidHex('#0F4C5C'), true);
  assert.equal(isValidHex('#12345'), false);
  assert.equal(isValidHex('0f4c5c'), false);
  assert.equal(isValidHex('#gggggg'), false);

  assert.equal(normalizeHex('#abc'), '#aabbcc');
  assert.equal(normalizeHex('  #0F4C5C '), '#0f4c5c');
  assert.equal(normalizeHex('bad', '#112233'), '#112233');
});

test('color space round-trips stay accurate within rounding tolerance', () => {
  const samples = ['#0f4c5c', '#e9c46a', '#2563eb', '#e11d48', '#ffffff', '#000000', '#84a98c'];
  for (const hex of samples) {
    const rgb = hexToRgb(hex);

    const okBack = oklabToRgb(rgbToOklab(rgb));
    assert.ok(Math.abs(okBack.r - rgb.r) <= 1, `OKLab R mismatch for ${hex}`);
    assert.ok(Math.abs(okBack.g - rgb.g) <= 1, `OKLab G mismatch for ${hex}`);
    assert.ok(Math.abs(okBack.b - rgb.b) <= 1, `OKLab B mismatch for ${hex}`);

    const oklchBack = oklabToRgb(oklchToOklab(oklabToOklch(rgbToOklab(rgb))));
    assert.ok(Math.abs(oklchBack.r - rgb.r) <= 1, `OKLCH R mismatch for ${hex}`);
    assert.ok(Math.abs(oklchBack.g - rgb.g) <= 1, `OKLCH G mismatch for ${hex}`);
    assert.ok(Math.abs(oklchBack.b - rgb.b) <= 1, `OKLCH B mismatch for ${hex}`);

    const hslBack = hslToRgb(rgbToHsl(rgb));
    assert.ok(Math.abs(hslBack.r - rgb.r) <= 1, `HSL R mismatch for ${hex}`);
    assert.ok(Math.abs(hslBack.g - rgb.g) <= 1, `HSL G mismatch for ${hex}`);
    assert.ok(Math.abs(hslBack.b - rgb.b) <= 1, `HSL B mismatch for ${hex}`);

    const labBack = labToRgb(rgbToLab(rgb));
    assert.ok(Math.abs(labBack.r - rgb.r) <= 1, `Lab R mismatch for ${hex}`);
    assert.ok(Math.abs(labBack.g - rgb.g) <= 1, `Lab G mismatch for ${hex}`);
    assert.ok(Math.abs(labBack.b - rgb.b) <= 1, `Lab B mismatch for ${hex}`);
  }
});

test('interpolation respects color spaces and shorter vs longer hue', () => {
  const blue = hexToRgb('#0000ff');
  const yellow = hexToRgb('#ffff00');

  const srgbMid = interpolateColor(blue, yellow, 0.5, 'srgb');
  assert.equal(rgbToHex(srgbMid), '#808080'); // classic gray dead zone in sRGB

  const oklchMid = interpolateColor(blue, yellow, 0.5, 'oklch', 'shorter');
  const oklchLong = interpolateColor(blue, yellow, 0.5, 'oklch', 'longer');
  assert.notEqual(rgbToHex(oklchMid), '#808080');
  assert.notEqual(rgbToHex(oklchMid), rgbToHex(oklchLong));
});

test('dead-zone detector catches complementary muddy sRGB midpoints', () => {
  const complementary = [
    { id: 'a', color: '#0000ff', alpha: 1, position: 0 },
    { id: 'b', color: '#ffff00', alpha: 1, position: 100 },
  ];
  const curve = buildLightnessCurves(complementary, 41);
  assert.equal(curve.hasDeadZone, true);
  assert.ok(curve.maxDeltaL > 10, `expected >10% deltaL, got ${curve.maxDeltaL}`);
  assert.ok(curve.maxChromaDrop > 0.05, `expected chroma drop >0.05, got ${curve.maxChromaDrop}`);
});

test('WCAG luminance and contrast ratio match standard anchors', () => {
  const black = relativeLuminance({ r: 0, g: 0, b: 0 });
  const white = relativeLuminance({ r: 255, g: 255, b: 255 });
  assert.equal(black, 0);
  assert.equal(white, 1);
  assert.equal(contrastRatio(white, black), 21);
  assert.equal(contrastRatio(white, white), 1);
});

test('worked example matches default Aurora Veil preset exactly', () => {
  const cfg = createDefaultConfig();
  assert.equal(cfg.type, 'linear');
  assert.equal(cfg.angle, 125);
  assert.equal(cfg.colorSpace, 'oklch');
  assert.equal(cfg.hueMethod, 'shorter');
  assert.equal(cfg.stops[0].color, '#0f4c5c');
  assert.equal(cfg.stops[1].color, '#e9c46a');

  const css = generateCssExport(cfg);
  assert.equal(
    css,
    'background: linear-gradient(125deg, #0f4c5c 0%, #e9c46a 100%);\nbackground: linear-gradient(125deg in oklch shorter hue, #0f4c5c 0%, #e9c46a 100%);',
  );

  const srgbMid = sampleGradientAt(cfg.stops, 50, 'srgb');
  const oklchMid = sampleGradientAt(cfg.stops, 50, 'oklch');
  assert.equal(srgbMid.hex, '#7c8863');
  assert.equal(oklchMid.hex, '#55936a');

  const curve = buildLightnessCurves(cfg.stops, 41);
  assert.equal(curve.srgbMidChroma, 0.055);
  assert.equal(curve.oklchMidChroma, 0.09);

  const audit = auditGradientContrast(cfg, 21);
  assert.equal(audit.dark.avgRatio, 5.41);
  assert.equal(audit.dark.worstRatio, 1.88);
  assert.equal(audit.dark.avgRating.aa, true);
  assert.equal(audit.white.avgRatio, 3.3);
  assert.equal(audit.white.worstRatio, 1.67);
  assert.equal(audit.recommended, 'dark');

  const svg = generateSvgExport(cfg, 1200, 630);
  assert.equal(svg.length, 1112);
});

test('all 12 curated presets are valid and export CSS, Tailwind v4, and SVG', () => {
  assert.equal(GRADIENT_PRESETS.length, 12);
  for (const preset of GRADIENT_PRESETS) {
    const cfg = applyPreset(preset);
    assert.deepEqual(validateConfig(cfg), [], `preset ${preset.id} failed validation`);
    assert.ok(buildGradientValue(cfg).includes('gradient('));
    assert.ok(generateTailwindExport(cfg).includes('@utility gradient-custom'));
    const svg = generateSvgExport(cfg, 1200, 630);
    assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
    assert.ok(buildResampledCssGradient(cfg, cfg.colorSpace, 9).includes('gradient('));
  }
});

test('repeating, radial, and conic exports produce valid syntax', () => {
  const base = createDefaultConfig();
  const radial = { ...base, type: 'radial' as const, repeating: true, radialShape: 'circle' as const, radialSize: 'closest-side' as const, posX: 25, posY: 75 };
  assert.ok(buildGradientValue(radial).startsWith('repeating-radial-gradient(circle closest-side at 25% 75% in oklch shorter hue,'));
  const radialSvg = generateSvgExport(radial);
  assert.ok(radialSvg.includes('<radialGradient '));
  assert.ok(radialSvg.includes('spreadMethod="repeat"'));

  const conic = { ...base, type: 'conic' as const, repeating: false, angle: 90, posX: 50, posY: 50 };
  assert.ok(buildGradientValue(conic).startsWith('conic-gradient(from 90deg at 50% 50% in oklch shorter hue,'));
  const conicSvg = generateSvgExport(conic, 600, 600);
  assert.ok(conicSvg.includes('<path d="M 300 300'));
});

test('stop manipulation respects min/max bounds and ordering', () => {
  const start = createDefaultConfig().stops;
  const reversed = reverseStops(start);
  assert.equal(reversed[0].color, '#e9c46a');
  assert.equal(reversed[0].position, 0);

  let stops = addStopAt(start, 50, 'oklch', 'shorter');
  assert.equal(stops.length, 3);
  assert.deepEqual(stops.map((s) => s.position), [0, 50, 100]);

  stops = duplicateStop(stops, stops[1].id);
  assert.equal(stops.length, 4);

  const even = distributeStops(stops);
  assert.equal(even[0].position, 0);
  assert.equal(even[even.length - 1].position, 100);

  // Fill up to max (8) and ensure extra adds are blocked
  while (stops.length < BOUNDS.maxStops) {
    stops = addStopAt(stops, 33, 'oklch', 'shorter');
  }
  assert.equal(stops.length, BOUNDS.maxStops);
  assert.equal(addStopAt(stops, 20, 'oklch', 'shorter').length, BOUNDS.maxStops);
  assert.equal(duplicateStop(stops, stops[0].id).length, BOUNDS.maxStops);

  // Reduce down to min (2) and ensure extra removes are blocked
  while (stops.length > BOUNDS.minStops) {
    stops = removeStop(stops, stops[0].id);
  }
  assert.equal(stops.length, BOUNDS.minStops);
  assert.equal(removeStop(stops, stops[0].id).length, BOUNDS.minStops);

  const unsorted = [
    { id: '2', color: '#ffffff', alpha: 1, position: 80 },
    { id: '1', color: '#000000', alpha: 1, position: 20 },
  ];
  assert.deepEqual(sortStops(unsorted).map((s) => s.id), ['1', '2']);
});

test('validateConfig catches invalid bounds and colors', () => {
  const valid = createDefaultConfig();
  assert.deepEqual(validateConfig(valid), []);

  assert.ok(validateConfig({ ...valid, stops: [valid.stops[0]] }).includes('tooFewStops'));
  assert.ok(validateConfig({ ...valid, angle: 400 }).includes('angleOutOfRange'));
  assert.ok(
    validateConfig({
      ...valid,
      stops: [
        { ...valid.stops[0], color: 'nope', position: 120, alpha: 2 },
        valid.stops[1],
      ],
    }).includes('invalidHex'),
  );
  assert.ok(
    validateConfig({
      ...valid,
      stops: [
        { ...valid.stops[0], position: 120 },
        valid.stops[1],
      ],
    }).includes('positionOutOfRange'),
  );
  assert.ok(
    validateConfig({
      ...valid,
      stops: [
        { ...valid.stops[0], alpha: -0.2 },
        valid.stops[1],
      ],
    }).includes('alphaOutOfRange'),
  );
});
