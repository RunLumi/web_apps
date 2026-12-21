import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BOUNDS,
  CURATED_PALETTES,
  DEFAULT_CONFIG,
  PATTERN_IDS,
  buildStandaloneSvg,
  computeContrastReport,
  createDefaultConfig,
  encodeSvgDataUri,
  estimateGzipBytes,
  generatePatternOutput,
  getEffectiveTile,
  invertHexColor,
  invertPatternColors,
  isValidClassName,
  isValidHexColor,
  normalizeHex6,
  sanitizeClassName,
  swapPatternColors,
  utf8ByteLength,
  validateConfig,
} from '../src/apps/css-stripe-pattern-maker/pattern.ts';

test('worked example matches default configuration metrics and contrast exactly', () => {
  const out = generatePatternOutput(DEFAULT_CONFIG);

  assert.equal(out.safeClassName, 'bg-pattern');
  assert.deepEqual(out.tile, { width: 24, height: 24 });
  assert.equal(out.contrast.averageHex, '#ddf4f0');
  assert.equal(out.contrast.darkRatio, 15.49);
  assert.equal(out.contrast.lightRatio, 1.15);
  assert.equal(out.contrast.bestInkTone, 'dark');
  assert.equal(out.contrast.grade, 'AAA');
  assert.equal(out.contrast.darkGrade, 'AAA');
  assert.equal(out.contrast.lightGrade, 'Fail');

  assert.deepEqual(out.metrics.css, { bytes: 285, gzipBytes: 187 });
  assert.deepEqual(out.metrics.tailwind, { bytes: 293, gzipBytes: 194 });
  assert.deepEqual(out.metrics.svg, { bytes: 707, gzipBytes: 330 });
  assert.deepEqual(out.metrics.svgDataUriCss, { bytes: 922, gzipBytes: 457 });
});

test('all 12 patterns generate clean pure CSS, UTF-8 SVG data URIs, standalone SVG, and Tailwind v4', () => {
  assert.equal(PATTERN_IDS.length, 12);

  for (const patternId of PATTERN_IDS) {
    for (const useSecondary of [true, false]) {
      const cfg = {
        ...createDefaultConfig(),
        patternId,
        useSecondary,
      };
      const out = generatePatternOutput(cfg);
      const outAgain = generatePatternOutput(cfg);

      // Pure CSS must have zero url() and zero external links
      assert.match(out.css, /^\.bg-pattern \{/);
      assert.match(out.css, /background-color: #f0fdfa;/);
      assert.match(out.css, /background-image:/);
      assert.doesNotMatch(out.css, /url\(/i);
      assert.doesNotMatch(out.css, /https?:/i);

      // Tailwind v4 utility
      assert.match(out.tailwind, /^@utility bg-pattern \{/);
      assert.doesNotMatch(out.tailwind, /url\(/i);

      // Standalone SVG invariants
      assert.match(out.svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
      assert.match(out.svg, /viewBox="0 0 \d+ \d+"/);
      assert.doesNotMatch(out.svg, /<title\b/i);
      assert.doesNotMatch(out.svg, /\bdir=/i);
      assert.doesNotMatch(out.svg.replaceAll('http://www.w3.org/2000/svg', ''), /https?:/i);

      // Data URI MUST include ;charset=utf-8,
      assert.ok(
        out.svgDataUri.startsWith('data:image/svg+xml;charset=utf-8,'),
        `${patternId} data URI missing ;charset=utf-8,`,
      );
      assert.ok(out.svgDataUriCss.includes('url("data:image/svg+xml;charset=utf-8,'));
      assert.equal(out.svgDataUri.includes('#'), false, `${patternId} data URI contains unescaped #`);

      // Contrast bounds
      assert.match(out.contrast.averageHex, /^#[0-9a-f]{6}$/);
      assert.ok(out.contrast.darkRatio >= 1 && out.contrast.darkRatio <= 21);
      assert.ok(out.contrast.lightRatio >= 1 && out.contrast.lightRatio <= 21);

      // Deterministic metrics
      assert.ok(out.metrics.css.bytes > 0);
      assert.ok(out.metrics.svg.bytes > 0);
      assert.ok(out.metrics.svgDataUriCss.bytes > out.metrics.svg.bytes);
      assert.equal(out.metrics.css.gzipBytes, outAgain.metrics.css.gzipBytes);
      assert.equal(out.metrics.svg.gzipBytes, outAgain.metrics.svg.gzipBytes);
      assert.equal(out.metrics.tailwind.bytes, utf8ByteLength(out.tailwind));
      assert.equal(out.metrics.css.gzipBytes, estimateGzipBytes(out.css));
    }
  }
});

test('45° and 135° seamless SVG diagonal stripes use exact 1:1 slope coordinates', () => {
  for (const angle of [45, 135]) {
    const svg = buildStandaloneSvg({
      ...createDefaultConfig(),
      patternId: 'diagonal-stripes',
      angle,
      tileSize: 24,
    });
    assert.ok(svg.includes('<line '), `expected wrapped <line> geometry for ${angle}°`);
    assert.doesNotMatch(svg, /patternTransform=/);
    if (angle === 45) {
      assert.ok(svg.includes('y1="48"') && svg.includes('y2="-24"'));
    } else {
      assert.ok(svg.includes('y1="-24"') && svg.includes('y2="48"'));
    }
  }

  // Non-orthogonal angle uses patternTransform fallback cleanly
  const angledSvg = buildStandaloneSvg({
    ...createDefaultConfig(),
    patternId: 'diagonal-stripes',
    angle: 37,
    tileSize: 24,
  });
  assert.match(angledSvg, /patternTransform="rotate\(-53\)"/);
});

test('isometric-cubes uses equilateral 1 : sqrt(3) tile aspect ratio', () => {
  const tile = getEffectiveTile({
    ...createDefaultConfig(),
    patternId: 'isometric-cubes',
    tileSize: 40,
  });
  assert.deepEqual(tile, { width: 40, height: 69 });
});

test('all 10 curated palettes are unique and contain valid 6-digit hex colors', () => {
  assert.equal(CURATED_PALETTES.length, 10);
  const ids = new Set<string>();
  for (const palette of CURATED_PALETTES) {
    assert.equal(ids.has(palette.id), false);
    ids.add(palette.id);
    assert.match(palette.primaryColor, /^#[0-9a-f]{6}$/);
    assert.match(palette.secondaryColor, /^#[0-9a-f]{6}$/);
    assert.match(palette.baseColor, /^#[0-9a-f]{6}$/);
  }
});

test('color swap and invert helpers are reversible and contrast adapts to dark vs light palettes', () => {
  const cfg = createDefaultConfig();
  const swapped = swapPatternColors(cfg);
  assert.equal(swapped.primaryColor, cfg.secondaryColor);
  assert.equal(swapped.secondaryColor, cfg.primaryColor);
  assert.deepEqual(swapPatternColors(swapped), cfg);

  assert.equal(invertHexColor('#000000'), '#ffffff');
  assert.equal(invertHexColor('#ffffff'), '#000000');
  assert.equal(invertHexColor('#0f766e'), '#f08991');

  const inverted = invertPatternColors(cfg);
  assert.deepEqual(invertPatternColors(inverted), cfg);

  // Dark blueprint palette recommends white ink
  const blueprint = CURATED_PALETTES.find((p) => p.id === 'blueprint')!;
  const report = computeContrastReport({
    ...cfg,
    patternId: 'blueprint-grid',
    primaryColor: blueprint.primaryColor,
    secondaryColor: blueprint.secondaryColor,
    baseColor: blueprint.baseColor,
  });
  assert.equal(report.bestInkTone, 'light');
  assert.ok(report.lightRatio > report.darkRatio);
});

test('validation enforces bounds, hex formats, and class names', () => {
  assert.deepEqual(validateConfig(DEFAULT_CONFIG), {});

  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('#0F766E'), true);
  assert.equal(isValidHexColor('#12345'), false);
  assert.equal(isValidHexColor('teal'), false);
  assert.equal(normalizeHex6('#abc'), '#aabbcc');

  assert.equal(isValidClassName('bg-pattern_1'), true);
  assert.equal(isValidClassName('123bad'), false);
  assert.equal(isValidClassName('BadCase'), false);
  assert.equal(sanitizeClassName('  123 My Pattern!! '), 'my-pattern-');
  assert.equal(sanitizeClassName('!!!'), 'bg-pattern');

  const invalid = validateConfig({
    ...DEFAULT_CONFIG,
    className: '99-invalid',
    primaryColor: 'not-hex',
    secondaryColor: '#12',
    baseColor: '#zzzzzz',
    angle: BOUNDS.angleMax + 1,
    strokeWidth: BOUNDS.strokeMin - 1,
    tileSize: BOUNDS.tileMax + 10,
    opacity: BOUNDS.opacityMin - 1,
  });

  assert.equal(invalid.className, 'className');
  assert.equal(invalid.primaryColor, 'primaryColor');
  assert.equal(invalid.secondaryColor, 'secondaryColor');
  assert.equal(invalid.baseColor, 'baseColor');
  assert.equal(invalid.angle, 'angle');
  assert.equal(invalid.strokeWidth, 'strokeWidth');
  assert.equal(invalid.tileSize, 'tileSize');
  assert.equal(invalid.opacity, 'opacity');
});

test('encodeSvgDataUri always emits charset=utf-8 and escapes special SVG characters', () => {
  const uri = encodeSvgDataUri('<svg xmlns="http://www.w3.org/2000/svg"><rect fill="#000" /></svg>');
  assert.ok(uri.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.ok(uri.includes('%23000'));
  assert.ok(uri.includes('%3Csvg'));
  assert.ok(uri.includes('%3E'));
});

test('en.json and vi.json have exact 1:1 ui key parity and clean content', () => {
  const en = JSON.parse(
    fs.readFileSync(path.resolve('src/apps/css-stripe-pattern-maker/locales/en.json'), 'utf8'),
  );
  const vi = JSON.parse(
    fs.readFileSync(path.resolve('src/apps/css-stripe-pattern-maker/locales/vi.json'), 'utf8'),
  );

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(viKeys, enKeys);

  for (const [localeName, doc] of [
    ['en', en],
    ['vi', vi],
  ] as const) {
    assert.equal(doc.steps.length, 3, `${localeName} must have 3 steps`);
    assert.ok(doc.faqs.length >= 2, `${localeName} must have >= 2 faqs`);
    const raw = JSON.stringify(doc);
    assert.doesNotMatch(raw, /\bTODO\b/i);
    assert.doesNotMatch(raw, /\bnoindex\b/i);
    assert.doesNotMatch(raw, /https?:\/\//i);
    for (const [k, v] of Object.entries(doc.ui)) {
      assert.ok(typeof v === 'string' && v.trim().length > 0, `${localeName}.ui.${k} is empty`);
    }
  }
});
