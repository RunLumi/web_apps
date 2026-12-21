import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CARD_ARCHETYPES,
  DEPTH_PRESETS,
  STUDIO_SCENES,
  buildCssExport,
  buildExportCode,
  buildStandaloneHtml,
  compositeHex,
  computeConcentricRadii,
  computeLayerTokens,
  computeLightVector,
  computeTiltTransform,
  createDefaultConfig,
  evaluateGlassContrast,
  getContrastRatio,
  getRecommendedPolarity,
  getRelativeLuminance,
  getStudioStats,
  getWcagLevel,
  hexToRgbaString,
  isValidHexColor,
  normalizeHex6,
} from '../src/apps/glassmorphism-card-studio/cardStudio.ts';

test('catalogs expose 6 distinct archetypes, 6 scenes, and 4 depth presets', () => {
  assert.equal(CARD_ARCHETYPES.length, 6);
  assert.equal(new Set(CARD_ARCHETYPES.map((a) => a.id)).size, 6);

  assert.equal(STUDIO_SCENES.length, 6);
  assert.equal(new Set(STUDIO_SCENES.map((s) => s.id)).size, 6);
  for (const scene of STUDIO_SCENES) {
    assert.ok(!scene.backgroundImage.includes('http://') && !scene.backgroundImage.includes('https://'));
    assert.ok(isValidHexColor(scene.lightHex));
    assert.ok(isValidHexColor(scene.midHex));
    assert.ok(isValidHexColor(scene.darkHex));
  }

  assert.equal(DEPTH_PRESETS.length, 4);
  assert.equal(new Set(DEPTH_PRESETS.map((p) => p.id)).size, 4);
});

test('default worked example matches exact documented numbers', () => {
  const cfg = createDefaultConfig();
  assert.equal(cfg.archetype, 'pricing');
  assert.equal(cfg.sceneId, 'aurora-cobalt');
  assert.equal(cfg.depthPreset, 'floating');
  assert.equal(cfg.tintColor, '#0f172a');
  assert.equal(cfg.tintOpacity, 0.56);
  assert.equal(cfg.blur, 20);
  assert.equal(cfg.saturation, 175);
  assert.equal(cfg.outerRadius, 28);
  assert.equal(cfg.padding, 20);
  assert.equal(cfg.lightAngle, 135);

  const radii = computeConcentricRadii(cfg.outerRadius, cfg.padding, cfg.innerPadding);
  assert.equal(radii.innerRadius, 8);
  assert.equal(radii.chipRadius, 6);
  assert.equal(radii.buttonRadius, 7);
  assert.equal(radii.isExactConcentric, true);
  assert.equal(radii.opticalRatio, 0.29);

  const light = computeLightVector(cfg.lightAngle, cfg.borderStrength, 0.65);
  assert.equal(light.topBorderAlpha, 0.453);
  assert.equal(light.leftBorderAlpha, 0.453);
  assert.equal(light.rightBorderAlpha, 0.166);
  assert.equal(light.bottomBorderAlpha, 0.166);
  assert.equal(light.shadowOffsetX, 8.5);
  assert.equal(light.shadowOffsetY, 20.5);

  const contrast = evaluateGlassContrast(cfg);
  assert.equal(contrast.midComposited, '#162654');
  assert.equal(contrast.lightComposited, '#216085');
  assert.equal(contrast.darkComposited, '#0d1428');
  assert.equal(contrast.midRatio, 13.94);
  assert.equal(contrast.lightRatio, 6.52);
  assert.equal(contrast.darkRatio, 17.49);
  assert.equal(contrast.worstRatio, 6.52);
  assert.equal(contrast.midLevel, 'AAA');
  assert.equal(contrast.lightLevel, 'AA');
  assert.equal(contrast.darkLevel, 'AAA');
  assert.equal(contrast.worstLevel, 'AA');
  assert.equal(contrast.aaPass, true);

  const stats = getStudioStats(cfg);
  assert.equal(stats.innerRadius, 8);
  assert.equal(stats.worstRatio, 6.52);
  assert.equal(stats.midRatio, 13.94);
  assert.equal(stats.cssBytes, 2110);
  assert.equal(stats.layerCount, 3);
});

test('concentric corner radius clamps cleanly at boundaries', () => {
  const tight = computeConcentricRadii(16, 20, 12);
  assert.equal(tight.innerRadius, 0);
  assert.equal(tight.isExactConcentric, false);
  assert.equal(tight.recommendedMinOuter, 26);
  assert.equal(tight.opticalRatio, 0);

  const equal = computeConcentricRadii(20, 20, 10);
  assert.equal(equal.innerRadius, 0);
  assert.equal(equal.isExactConcentric, false);

  const overBounds = computeConcentricRadii(999, 1, 99);
  assert.equal(overBounds.outerRadius, 48);
  assert.equal(overBounds.padding, 8);
  assert.equal(overBounds.innerPadding, 20);
  assert.equal(overBounds.innerRadius, 40);
});

test('directional light vector maps specular edges consistently and wraps angles', () => {
  const topDown = computeLightVector(180, 0.4);
  assert.ok(topDown.topBorderAlpha > topDown.bottomBorderAlpha);
  assert.equal(topDown.leftBorderAlpha, topDown.rightBorderAlpha);

  const fromRight = computeLightVector(270, 0.4);
  assert.ok(fromRight.rightBorderAlpha > fromRight.leftBorderAlpha);

  const wrappedNeg = computeLightVector(-45, 0.4);
  const wrappedPos = computeLightVector(315, 0.4);
  assert.deepEqual(wrappedNeg, wrappedPos);
});

test('hex validation, normalization, compositing, and WCAG helpers handle edge cases', () => {
  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('0f172a'), true);
  assert.equal(isValidHexColor('#12345'), false);
  assert.equal(isValidHexColor('not-a-hex'), false);

  assert.equal(normalizeHex6('#AbC'), '#aabbcc');
  assert.equal(normalizeHex6('zzz', '#0f172a'), '#0f172a');

  assert.equal(hexToRgbaString('#000', 0.5), 'rgba(0, 0, 0, 0.5)');
  assert.equal(compositeHex('#ffffff', 0.5, '#000000'), '#808080');
  assert.equal(getRelativeLuminance('#000000'), 0);
  assert.equal(Math.round(getContrastRatio('#ffffff', '#000000')), 21);

  assert.equal(getWcagLevel(7.1), 'AAA');
  assert.equal(getWcagLevel(4.5), 'AA');
  assert.equal(getWcagLevel(3.2), 'AA Large');
  assert.equal(getWcagLevel(2.1), 'Fail');

  const brightPolarity = getRecommendedPolarity({
    tintColor: '#ffffff',
    tintOpacity: 0.72,
    sceneId: 'nordic-mist',
  });
  assert.equal(brightPolarity, 'dark');

  const darkPolarity = getRecommendedPolarity({
    tintColor: '#0f172a',
    tintOpacity: 0.72,
    sceneId: 'obsidian-neon',
  });
  assert.equal(darkPolarity, 'light');
});

test('3-layer elevation tokens derive nested and ghost layers', () => {
  const cfg = createDefaultConfig();
  const tokens = computeLayerTokens(cfg);
  assert.equal(tokens.base.radius, 28);
  assert.equal(tokens.inner.radius, 8);
  assert.equal(tokens.elevated.radius, 7);
  assert.equal(tokens.ghostBack1.radius, 28);
  assert.equal(tokens.ghostBack2.radius, 28);
  assert.ok(tokens.base.backdropFilter.includes('blur(20px)'));
  assert.ok(tokens.base.backdropFilter.includes('saturate(175%)'));

  const notifStats = getStudioStats({ ...cfg, archetype: 'notification' });
  assert.equal(notifStats.layerCount, 5);
});

test('3D tilt transform clamps pointer inputs and respects disabled state', () => {
  const active = computeTiltTransform(2, -2, {
    tiltEnabled: true,
    tiltMax: 12,
    perspective: 1000,
  });
  assert.equal(active.rotateX, 12);
  assert.equal(active.rotateY, 12);
  assert.equal(active.glareX, 100);
  assert.equal(active.glareY, 0);
  assert.equal(active.transform, 'perspective(1000px) rotateX(12deg) rotateY(12deg)');

  const disabled = computeTiltTransform(0.8, 0.4, {
    tiltEnabled: false,
    tiltMax: 12,
    perspective: 1000,
  });
  assert.equal(disabled.transform, 'none');
  assert.equal(disabled.rotateX, 0);
  assert.equal(disabled.rotateY, 0);
});

test('CSS, Tailwind, React, and HTML exporters produce valid offline snippets', () => {
  const cfg = createDefaultConfig();

  const cssWithFallback = buildCssExport(cfg);
  assert.ok(cssWithFallback.includes('-webkit-backdrop-filter:'));
  assert.ok(cssWithFallback.includes('@supports not'));
  assert.ok(cssWithFallback.includes('--glass-radius-inner: 8px;'));
  assert.ok(cssWithFallback.includes('prefers-reduced-motion: no-preference'));

  const cssNoFallback = buildCssExport({ ...cfg, includeFallback: false, tiltEnabled: false });
  assert.ok(!cssNoFallback.includes('@supports not'));
  assert.ok(!cssNoFallback.includes('prefers-reduced-motion'));

  const tailwind = buildExportCode(cfg, 'tailwind');
  assert.ok(tailwind.includes('rounded-[28px]'));
  assert.ok(tailwind.includes('rounded-[8px]'));
  assert.ok(tailwind.includes('backdrop-blur-[20px]'));

  const react = buildExportCode(cfg, 'react');
  assert.ok(react.includes('export function GlassCard()'));
  assert.ok(react.includes('WebkitBackdropFilter:'));
  assert.ok(react.includes('borderRadius: 8'));

  const html = buildStandaloneHtml(cfg, 'Test <Card> & "Glass"');
  assert.ok(html.includes('<!doctype html>'));
  assert.ok(html.includes('Test &lt;Card&gt; &amp; &quot;Glass&quot;'));
  assert.ok(!html.includes('http://') && !html.includes('https://'));
});
