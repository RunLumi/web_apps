import assert from 'node:assert/strict';
import test from 'node:test';
import {
  auditStyle,
  BOUNDS,
  buildAuditReportJson,
  buildCssSnippet,
  compositeOver,
  contrastRatio,
  DEFAULT_CONFIG,
  isLargeText,
  normalizeHex,
  PRESET_ORDER,
  PRESETS,
  relativeLuminance,
  roundedRectArea,
  roundedRectPerimeter,
  suggestCompliantColor,
  validateConfig,
  type StyleConfig,
} from '../src/apps/focus-ring-button-state-tester/focusAudit.ts';

test('normalizeHex handles 3-digit, 6-digit, whitespace, and rejects invalid inputs', () => {
  assert.equal(normalizeHex('#abc'), '#AABBCC');
  assert.equal(normalizeHex('  1d4ed8 '), '#1D4ED8');
  assert.equal(normalizeHex('#FFFFFF'), '#FFFFFF');
  assert.equal(normalizeHex('#12345'), null);
  assert.equal(normalizeHex('#GGGGGG'), null);
  assert.equal(normalizeHex(''), null);
});

test('relativeLuminance and contrastRatio satisfy WCAG 2.x mathematical invariants', () => {
  assert.equal(relativeLuminance('#000000'), 0);
  assert.equal(relativeLuminance('#FFFFFF'), 1);
  assert.ok(Math.abs(contrastRatio('#000000', '#FFFFFF') - 21) < 1e-6);
  assert.ok(Math.abs(contrastRatio('#FFFFFF', '#000000') - 21) < 1e-6);
  assert.equal(contrastRatio('#1D4ED8', '#1D4ED8'), 1);
  assert.ok(Math.abs(contrastRatio('#767676', '#FFFFFF') - 4.542) < 0.01);
});

test('compositeOver accurately blends foreground opacity over background', () => {
  assert.equal(compositeOver('#000000', '#FFFFFF', 0), '#FFFFFF');
  assert.equal(compositeOver('#000000', '#FFFFFF', 1), '#000000');
  assert.equal(compositeOver('#000000', '#FFFFFF', 0.5), '#808080');
});

test('roundedRectPerimeter and roundedRectArea match exact geometry', () => {
  // Sharp rectangle (r = 0)
  assert.equal(roundedRectPerimeter(100, 40, 0), 280);
  assert.equal(roundedRectArea(100, 40, 0), 4000);
  // Circle (w = h = 20, r = 10)
  assert.ok(Math.abs(roundedRectPerimeter(20, 20, 10) - 2 * Math.PI * 10) < 1e-6);
  assert.ok(Math.abs(roundedRectArea(20, 20, 10) - Math.PI * 100) < 1e-6);
  // Oversized radius clamps to min(w, h) / 2
  assert.ok(Math.abs(roundedRectPerimeter(20, 20, 999) - 2 * Math.PI * 10) < 1e-6);
});

test('isLargeText applies WCAG 24px regular and 18.66px bold rules', () => {
  assert.equal(isLargeText(15, 600), false);
  assert.equal(isLargeText(18.66, 600), false);
  assert.equal(isLargeText(18.66, 700), true);
  assert.equal(isLargeText(23.9, 400), false);
  assert.equal(isLargeText(24, 400), true);
});

test('worked example: High-Contrast Cobalt matches exact verified audit metrics', () => {
  const audit = auditStyle(PRESETS['high-contrast-cobalt'].config);
  assert.equal(audit.overallPass, true);
  assert.equal(audit.passedCoreCount, 4);
  assert.equal(audit.totalCoreCount, 4);
  assert.equal(audit.textVsFill.ratio.toFixed(2), '6.70');
  assert.equal(audit.borderVsPage.ratio.toFixed(2), '9.90');
  assert.equal(audit.ringVsPage.ratio.toFixed(2), '17.06');
  assert.equal(audit.area.componentWidth, 135);
  assert.equal(audit.area.componentHeight, 43);
  assert.equal(audit.area.componentPerimeter.toFixed(1), '342.3');
  assert.equal(audit.area.minRequiredArea.toFixed(1), '684.5');
  assert.equal(audit.area.effectiveArea.toFixed(1), '1092.8');
  assert.equal(audit.area.areaRatio.toFixed(2), '1.60');
  assert.equal(audit.area.passesArea, true);
  assert.equal(audit.failingBackdropCount, 2);
});

test('Emerald Dark Mode double-halo passes all four light and dark backdrops', () => {
  const audit = auditStyle(PRESETS['emerald-dark-mode'].config);
  assert.equal(audit.overallPass, true);
  assert.equal(audit.failingBackdropCount, 0);

  const white = audit.backdrops.find((b) => b.id === 'white');
  assert.ok(white);
  assert.equal(white.ringRatio.toFixed(2), '1.92');
  assert.equal(white.effectiveRatio.toFixed(2), '17.85');
  assert.equal(white.passes, true);
  assert.equal(white.passesRingAlone, false);
});

test('every preset matches its declared expectedPass flag', () => {
  for (const id of PRESET_ORDER) {
    const preset = PRESETS[id];
    assert.deepEqual(validateConfig(preset.config), [], `preset ${id} should be valid`);
    const audit = auditStyle(preset.config);
    assert.equal(
      audit.overallPass,
      preset.expectedPass,
      `preset ${id} expectedPass=${preset.expectedPass} got ${audit.overallPass}`,
    );
  }
});

test('Warm Terracotta intentional fail produces valid auto-fix suggestions that resolve failures', () => {
  const cfg = PRESETS['warm-terracotta'].config;
  const audit = auditStyle(cfg);
  assert.equal(audit.overallPass, false);
  assert.equal(audit.passedCoreCount, 0);
  assert.equal(audit.totalCoreCount, 5); // offset === 0 triggers ringVsFill check
  assert.equal(audit.textVsFill.ratio.toFixed(2), '3.56');
  assert.equal(audit.ringVsPage.ratio.toFixed(2), '1.59');
  assert.equal(audit.area.areaRatio.toFixed(2), '0.25');
  assert.equal(audit.area.dashFactor, 0.5);

  assert.equal(audit.suggestions.buttonText, '#212121');
  assert.equal(audit.suggestions.borderColor, '#E96B05');
  assert.equal(audit.suggestions.ringColor, '#613201');

  const fixed: StyleConfig = {
    ...cfg,
    buttonText: audit.suggestions.buttonText!,
    borderColor: audit.suggestions.borderColor!,
    ringColor: audit.suggestions.ringColor!,
    ringStyle: 'solid',
    ringWidth: 3,
  };
  const after = auditStyle(fixed);
  assert.equal(after.overallPass, true);
  assert.equal(after.textVsFill.status, 'pass');
  assert.equal(after.borderVsPage.status, 'pass');
  assert.equal(after.ringVsPage.status, 'pass');
  assert.equal(after.ringVsFill.status, 'pass');
  assert.equal(after.area.passesArea, true);
});

test('borderWidth === 0 checks button fill vs page background', () => {
  const cfg: StyleConfig = {
    ...DEFAULT_CONFIG,
    borderWidth: 0,
    borderColor: '#FFFFFF', // intentionally terrible border color that should be ignored
  };
  const audit = auditStyle(cfg);
  assert.equal(audit.borderVsPage.noteKey, 'borderZeroFallback');
  assert.equal(audit.borderVsPage.foreground, '#1D4ED8');
  assert.equal(audit.borderVsPage.status, 'pass');
});

test('suggestCompliantColor returns null when already compliant and enforces ratio when failing', () => {
  assert.equal(suggestCompliantColor('#000000', '#FFFFFF', 4.5), null);
  const fixedDual = suggestCompliantColor('#94A3B8', ['#FFFFFF', '#1D4ED8'], 3.0);
  assert.ok(fixedDual);
  assert.ok(contrastRatio(fixedDual, '#FFFFFF') >= 3.0);
  assert.ok(contrastRatio(fixedDual, '#1D4ED8') >= 3.0);
});

test('validateConfig catches invalid hex values and out-of-bounds geometry', () => {
  const bad: StyleConfig = {
    ...DEFAULT_CONFIG,
    pageBg: 'not-a-hex',
    ringColor: '#12',
    borderWidth: BOUNDS.maxBorderWidth + 1,
    ringWidth: 0,
    ringOffset: BOUNDS.minRingOffset - 1,
    borderRadius: 99,
    padX: 2,
    padY: 100,
    fontSize: 8,
    fontWeight: Number.NaN,
  };
  const errs = validateConfig(bad);
  assert.ok(errs.includes('errPageBg'));
  assert.ok(errs.includes('errRingColor'));
  assert.ok(errs.includes('errBorderWidth'));
  assert.ok(errs.includes('errRingWidth'));
  assert.ok(errs.includes('errRingOffset'));
  assert.ok(errs.includes('errBorderRadius'));
  assert.ok(errs.includes('errPadX'));
  assert.ok(errs.includes('errPadY'));
  assert.ok(errs.includes('errFontSize'));
  assert.ok(errs.includes('errFontWeight'));
});

test('buildCssSnippet emits valid styles for solid, dashed, and double-halo rings', () => {
  const solidCss = buildCssSnippet(DEFAULT_CONFIG, auditStyle(DEFAULT_CONFIG));
  assert.match(solidCss, /outline: 3px solid #0F172A;/);
  assert.match(solidCss, /outline-offset: 2px;/);

  const dashedCfg: StyleConfig = { ...DEFAULT_CONFIG, ringStyle: 'dashed' };
  const dashedCss = buildCssSnippet(dashedCfg, auditStyle(dashedCfg));
  assert.match(dashedCss, /outline: 3px dashed #0F172A;/);

  const haloCfg = PRESETS['emerald-dark-mode'].config;
  const haloCss = buildCssSnippet(haloCfg, auditStyle(haloCfg));
  assert.match(haloCss, /outline: none;/);
  assert.match(haloCss, /box-shadow: 0 0 0 2px #0F172A, 0 0 0 5px #34D399;/);
});

test('buildAuditReportJson produces parseable structured WCAG report', () => {
  const audit = auditStyle(DEFAULT_CONFIG);
  const raw = buildAuditReportJson(DEFAULT_CONFIG, audit);
  const parsed = JSON.parse(raw);
  assert.equal(parsed.standard, 'WCAG 2.1 / 2.2');
  assert.equal(parsed.overallPass, true);
  assert.equal(parsed.score, '4/4');
  assert.equal(parsed.checks.textVsFill.ratio, 6.7);
  assert.equal(parsed.backdrops.length, 4);
  assert.equal(parsed.focusArea2413.passesArea, true);
});
