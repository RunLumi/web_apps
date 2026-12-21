import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  BOUNDS,
  buildGoogleFontsUrl,
  computeScaleRatio,
  contrastRatio,
  controlsFromPairing,
  estimateReadingMinutes,
  evaluateWcagContrast,
  filterPairingsByVibe,
  FONT_PAIRINGS,
  formatCodeSnippet,
  getPairingById,
  getThemeById,
  READING_THEMES,
  resolveActiveFonts,
  sanitizeControls,
  validateSampleText,
} from '../src/apps/font-pairing-previewer/pairings.ts';

test('contains all 12 curated Google Font pairings with unique IDs and offline fallback stacks', () => {
  assert.equal(FONT_PAIRINGS.length, 12);

  const expectedLabels = [
    'Playfair Display + Inter',
    'Fraunces + Plus Jakarta Sans',
    'Space Grotesk + DM Sans',
    'Merriweather + Source Sans 3',
    'Oswald + Lato',
    'Lora + Work Sans',
    'Sora + Inter',
    'Bitter + Open Sans',
    'Cormorant Garamond + Montserrat',
    'Instrument Serif + Geist',
    'IBM Plex Serif + IBM Plex Sans',
    'JetBrains Mono + Geist',
  ];

  assert.deepEqual(
    FONT_PAIRINGS.map((p) => p.label),
    expectedLabels,
  );

  const ids = new Set(FONT_PAIRINGS.map((p) => p.id));
  assert.equal(ids.size, 12);

  const genericKeywords = ['serif', 'sans-serif', 'monospace'];
  for (const pairing of FONT_PAIRINGS) {
    assert.ok(pairing.heading.family.length > 0);
    assert.ok(pairing.body.family.length > 0);
    assert.ok(pairing.heading.googleQuery.length > 0);
    assert.ok(pairing.body.googleQuery.length > 0);
    assert.ok(
      genericKeywords.some((g) => pairing.heading.fallbackStack.trim().endsWith(g)),
      `Heading stack for ${pairing.id} must end with generic family`,
    );
    assert.ok(
      genericKeywords.some((g) => pairing.body.fallbackStack.trim().endsWith(g)),
      `Body stack for ${pairing.id} must end with generic family`,
    );
  }
});

test('filters pairings accurately by vibe', () => {
  assert.equal(filterPairingsByVibe('all').length, 12);
  assert.equal(filterPairingsByVibe('editorial').length, 4);
  assert.equal(filterPairingsByVibe('modern').length, 3);
  assert.equal(filterPairingsByVibe('tech').length, 2);
  assert.equal(filterPairingsByVibe('classic').length, 3);

  const techIds = filterPairingsByVibe('tech').map((p) => p.id);
  assert.deepEqual(techIds, ['space-dm', 'jetbrains-geist']);
});

test('matches worked example numbers exactly for Playfair Display + Inter on Light Paper', () => {
  const pairing = getPairingById('playfair-inter');
  assert.ok(pairing);
  const theme = getThemeById('light-paper');

  assert.equal(pairing.defaults.headingSize, 44);
  assert.equal(pairing.defaults.headingWeight, 700);
  assert.equal(pairing.defaults.bodySize, 17);
  assert.equal(pairing.defaults.bodyWeight, 400);
  assert.equal(pairing.defaults.measureCh, 65);
  assert.equal(computeScaleRatio(44, 17), 2.59);

  const headingContrast = evaluateWcagContrast(theme.heading, theme.bg);
  const bodyContrast = evaluateWcagContrast(theme.body, theme.bg);
  const mutedContrast = evaluateWcagContrast(theme.muted, theme.bg);

  assert.equal(headingContrast.rounded, '16.83');
  assert.equal(headingContrast.grade, 'AAA');
  assert.equal(bodyContrast.rounded, '14.15');
  assert.equal(bodyContrast.grade, 'AAA');
  assert.equal(mutedContrast.rounded, '7.34');
  assert.equal(mutedContrast.grade, 'AAA');

  assert.equal(
    buildGoogleFontsUrl(pairing),
    'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700;800&family=Inter:wght@400;500;600;700&display=swap',
  );
});

test('all 4 reading themes meet accessible contrast standards', () => {
  assert.equal(READING_THEMES.length, 4);

  for (const theme of READING_THEMES) {
    const heading = evaluateWcagContrast(theme.heading, theme.bg);
    const body = evaluateWcagContrast(theme.body, theme.bg);
    const muted = evaluateWcagContrast(theme.muted, theme.bg);

    assert.equal(heading.aaaNormal, true, `${theme.id} heading should reach AAA`);
    assert.equal(body.aaaNormal, true, `${theme.id} body should reach AAA`);
    assert.equal(muted.aaNormal, true, `${theme.id} muted should reach at least AA`);
  }

  const hc = getThemeById('high-contrast');
  assert.equal(evaluateWcagContrast(hc.heading, hc.bg).rounded, '21.00');
});

test('handles WCAG contrast boundary cases and invalid hex strings', () => {
  assert.equal(evaluateWcagContrast('#000000', '#FFFFFF').rounded, '21.00');
  assert.equal(evaluateWcagContrast('#FFFFFF', '#FFFFFF').rounded, '1.00');
  assert.equal(evaluateWcagContrast('#FFFFFF', '#FFFFFF').grade, 'Fail');
  assert.equal(evaluateWcagContrast('#767676', '#FFFFFF').grade, 'AA');
  assert.equal(evaluateWcagContrast('#949494', '#FFFFFF').grade, 'AA Large');
  assert.ok(Math.abs(contrastRatio('#123456', '#ABCDEF') - contrastRatio('#ABCDEF', '#123456')) < 1e-12);
  assert.throws(() => contrastRatio('#FFF', '#000000'), /Invalid 6-digit hex/);
});

test('swaps heading and body roles cleanly across resolver and exported code', () => {
  const pairing = getPairingById('jetbrains-geist');
  assert.ok(pairing);
  const theme = getThemeById('slate-dark');

  const normal = resolveActiveFonts(pairing, false);
  const swapped = resolveActiveFonts(pairing, true);

  assert.equal(normal.heading.family, 'JetBrains Mono');
  assert.equal(normal.body.family, 'Geist');
  assert.equal(swapped.heading.family, 'Geist');
  assert.equal(swapped.body.family, 'JetBrains Mono');

  const swappedControls = controlsFromPairing(pairing, true);
  const cssVars = formatCodeSnippet(pairing, swappedControls, theme, 'css-vars');
  assert.match(cssVars, /--font-heading: 'Geist'/);
  assert.match(cssVars, /--font-body: 'JetBrains Mono'/);
});

test('formats css-vars, google-link, google-import, and tailwind snippets accurately', () => {
  const pairing = getPairingById('space-dm');
  assert.ok(pairing);
  const theme = getThemeById('warm-sepia');
  const controls = controlsFromPairing(pairing);

  const linkSnippet = formatCodeSnippet(pairing, controls, theme, 'google-link');
  assert.ok(linkSnippet.includes('<link rel="preconnect" href="https://fonts.googleapis.com">'));
  assert.ok(linkSnippet.includes('family=Space+Grotesk:wght@400;500;600;700&family=DM+Sans:wght@400;500;600;700'));

  const importSnippet = formatCodeSnippet(pairing, controls, theme, 'google-import');
  assert.equal(
    importSnippet,
    "@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=DM+Sans:wght@400;500;600;700&display=swap');",
  );

  const tailwindSnippet = formatCodeSnippet(pairing, controls, theme, 'tailwind');
  assert.ok(tailwindSnippet.startsWith('@theme {'));
  assert.ok(tailwindSnippet.includes('--font-display:'));
  assert.ok(tailwindSnippet.includes('--font-body:'));
  assert.ok(tailwindSnippet.includes('--container-measure: 66ch;'));

  const cssVars = formatCodeSnippet(pairing, controls, theme, 'css-vars');
  assert.ok(cssVars.startsWith(':root {'));
  assert.ok(cssVars.includes('--color-bg: #F4ECD8;'));
  assert.ok(cssVars.includes('--reading-measure: 66ch;'));
});

test('clamps out-of-range and non-finite typography controls', () => {
  const clamped = sanitizeControls({
    headingSize: 999,
    headingWeight: 749,
    headingLineHeight: Number.NaN,
    headingLetterSpacing: -0.5,
    bodySize: 2,
    bodyWeight: 950,
    bodyLineHeight: 9,
    bodyLetterSpacing: 1,
    measureCh: 120,
    swapped: false,
  });

  assert.equal(clamped.headingSize, BOUNDS.headingSize.max);
  assert.equal(clamped.headingWeight, 700);
  assert.equal(clamped.headingLineHeight, BOUNDS.headingLineHeight.min);
  assert.equal(clamped.headingLetterSpacing, BOUNDS.headingLetterSpacing.min);
  assert.equal(clamped.bodySize, BOUNDS.bodySize.min);
  assert.equal(clamped.bodyWeight, BOUNDS.bodyWeight.max);
  assert.equal(clamped.bodyLineHeight, BOUNDS.bodyLineHeight.max);
  assert.equal(clamped.bodyLetterSpacing, BOUNDS.bodyLetterSpacing.max);
  assert.equal(clamped.measureCh, BOUNDS.measureCh.max);
});

test('validates editable sample text and estimates reading minutes', () => {
  assert.deepEqual(validateSampleText('   ', 160), { ok: false, error: 'empty' });
  assert.deepEqual(validateSampleText('a'.repeat(161), 160), { ok: false, error: 'too_long' });
  assert.deepEqual(validateSampleText('  Hello  ', 160), { ok: true, value: 'Hello' });

  assert.equal(estimateReadingMinutes(''), 0);
  assert.equal(estimateReadingMinutes('One two three'), 1);
  assert.equal(estimateReadingMinutes(Array(420).fill('word').join(' ')), 2);
});

test('EN and VI locale files share identical ui keys with zero empty or TODO strings', () => {
  const enPath = resolve(process.cwd(), 'src/apps/font-pairing-previewer/locales/en.json');
  const viPath = resolve(process.cwd(), 'src/apps/font-pairing-previewer/locales/vi.json');
  const en = JSON.parse(readFileSync(enPath, 'utf8'));
  const vi = JSON.parse(readFileSync(viPath, 'utf8'));

  assert.deepEqual(Object.keys(en.ui).sort(), Object.keys(vi.ui).sort());
  assert.notEqual(en.title, vi.title);
  assert.notEqual(en.description, vi.description);
  assert.equal(en.steps.length, 3);
  assert.equal(vi.steps.length, 3);
  assert.ok(en.faqs.length >= 2 && en.faqs.length <= 3);
  assert.ok(vi.faqs.length >= 2 && vi.faqs.length <= 3);

  for (const [k, v] of Object.entries(en.ui)) {
    assert.ok(typeof v === 'string' && v.trim().length > 0, `Empty en.ui.${k}`);
    assert.ok(!v.includes('TODO'), `TODO in en.ui.${k}`);
  }
  for (const [k, v] of Object.entries(vi.ui)) {
    assert.ok(typeof v === 'string' && v.trim().length > 0, `Empty vi.ui.${k}`);
    assert.ok(!v.includes('TODO'), `TODO in vi.ui.${k}`);
  }
});
