import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BACKDROPS,
  CROSSHAIR_PRESETS,
  CS2_SHARECODE_DICTIONARY,
  DEFAULT_CONFIG,
  analyzeContrastAllMaps,
  buildCrosshairGeometry,
  buildExportFileContent,
  clampConfig,
  decodeCs2ShareCode,
  encodeCs2ShareCode,
  generateCs2Commands,
  generateSvgOverlay,
  generateValorantCode,
  getContrastRatio,
  getPresetConfig,
  getRelativeLuminance,
  isValidHexColor,
  normalizeHexColor,
  resolveCrosshairHex,
} from '../src/apps/fps-crosshair-generator/crosshair.ts';

test('all 8 iconic presets exist and clamp cleanly', () => {
  assert.equal(CROSSHAIR_PRESETS.length, 8);
  const ids = new Set(CROSSHAIR_PRESETS.map((p) => p.id));
  assert.equal(ids.size, 8);

  for (const preset of CROSSHAIR_PRESETS) {
    const clamped = clampConfig(preset.config);
    assert.deepEqual(clamped, preset.config, `preset ${preset.id} should already be within bounds`);
    const hex = resolveCrosshairHex(clamped);
    assert.equal(isValidHexColor(hex), true, `preset ${preset.id} resolved hex should be valid`);
  }
});

test('negative inner gap is preserved in config/CS2/SVG and clamped properly in geometry', () => {
  const cfg = clampConfig({
    ...DEFAULT_CONFIG,
    innerEnabled: true,
    innerLength: 2,
    innerThickness: 1,
    innerGap: -15, // below min -10
  });
  assert.equal(cfg.innerGap, -10);

  const geom = buildCrosshairGeometry({ ...cfg, innerGap: -6 });
  assert.equal(geom.effectiveGap, 0);
  const leftBar = geom.fills.find((r) => r.id === 'inner-left');
  const rightBar = geom.fills.find((r) => r.id === 'inner-right');
  assert.ok(leftBar && rightBar);
  assert.equal(leftBar.x + leftBar.width, 0);
  assert.equal(rightBar.x, 0);

  const cs2 = generateCs2Commands({ ...DEFAULT_CONFIG, innerGap: -2.5 });
  assert.ok(cs2.includes('cl_crosshairgap -2.5'));

  const val = generateValorantCode({ ...DEFAULT_CONFIG, innerGap: -2.5 });
  assert.ok(val.includes('0o;0'), 'negative CS2 gap should clamp to 0 in Valorant output');
});

test('T-shape hides top inner and outer lines while keeping bottom, left, and right', () => {
  const geom = buildCrosshairGeometry({
    ...DEFAULT_CONFIG,
    innerEnabled: true,
    outerEnabled: true,
    tShape: true,
    dotEnabled: true,
  });
  const ids = new Set(geom.fills.map((r) => r.id));
  assert.equal(ids.has('inner-top'), false);
  assert.equal(ids.has('outer-top'), false);
  assert.equal(ids.has('inner-bottom'), true);
  assert.equal(ids.has('inner-left'), true);
  assert.equal(ids.has('inner-right'), true);
  assert.equal(ids.has('outer-bottom'), true);
  assert.equal(ids.has('center-dot'), true);
});

test('recoil spread offset expands inner and outer gap symmetrically', () => {
  const cfg = getPresetConfig('dynamic-spray');
  const base = buildCrosshairGeometry(cfg, { spreadOffset: 0, scale: 1 });
  const expanded = buildCrosshairGeometry(cfg, { spreadOffset: 6, scale: 1 });

  assert.equal(expanded.effectiveGap, base.effectiveGap + 6);
  assert.ok(expanded.effectiveOuterGap > base.effectiveOuterGap);
});

test('CS2 console command generator outputs required cl_crosshair directives', () => {
  const cfg = getPresetConfig('crisp-t');
  const output = generateCs2Commands(cfg);
  assert.ok(output.includes('cl_crosshairstyle 4'));
  assert.ok(output.includes('cl_crosshairsize 3'));
  assert.ok(output.includes('cl_crosshairthickness 1'));
  assert.ok(output.includes('cl_crosshairgap -1'));
  assert.ok(output.includes('cl_crosshair_drawoutline 1'));
  assert.ok(output.includes('cl_crosshair_t 1'));
  assert.ok(output.includes('cl_crosshaircolor 1'));
  assert.ok(output.includes('cl_crosshaircolor_g 255'));
  assert.ok(output.includes('cl_crosshairalpha 255'));
});

test('CS2 share code encoder and decoder round-trip all 8 presets and custom hex', () => {
  const formatRe = /^CSGO-[A-Za-z0-9]{5}-[A-Za-z0-9]{5}-[A-Za-z0-9]{5}-[A-Za-z0-9]{5}-[A-Za-z0-9]{5}$/;

  for (const preset of CROSSHAIR_PRESETS) {
    const code = encodeCs2ShareCode(preset.config);
    assert.match(code, formatRe, `preset ${preset.id} share code format`);
    const body = code.slice(5).replaceAll('-', '');
    for (const ch of body) {
      assert.ok(
        CS2_SHARECODE_DICTIONARY.includes(ch),
        `character ${ch} must belong to Valve dictionary`,
      );
    }
    const decoded = decodeCs2ShareCode(code);
    assert.equal(decoded.ok, true, `preset ${preset.id} should decode cleanly`);
    if (decoded.ok) {
      assert.equal(decoded.checksumValid, true);
      assert.equal(decoded.config.innerEnabled, preset.config.innerEnabled);
      assert.equal(decoded.config.innerGap, preset.config.innerGap);
      assert.equal(decoded.config.innerThickness, preset.config.innerThickness);
      assert.equal(decoded.config.tShape, preset.config.tShape);
      assert.equal(decoded.config.dotEnabled, preset.config.dotEnabled);
      assert.equal(decoded.config.outlineEnabled, preset.config.outlineEnabled);
      assert.equal(decoded.config.colorPreset, preset.config.colorPreset);
      assert.equal(decoded.config.outerEnabled, preset.config.outerEnabled);
      assert.equal(decoded.config.firingError, preset.config.firingError);
      assert.equal(decoded.config.movementError, preset.config.movementError);
    }
  }

  const customCfg = clampConfig({
    ...DEFAULT_CONFIG,
    colorPreset: 'custom',
    customHex: '#33CC99',
    innerGap: -3.5,
  });
  const customCode = encodeCs2ShareCode(customCfg);
  const customDecoded = decodeCs2ShareCode(customCode);
  assert.equal(customDecoded.ok, true);
  if (customDecoded.ok) {
    assert.equal(customDecoded.config.colorPreset, 'custom');
    assert.equal(customDecoded.config.customHex, '#33CC99');
    assert.equal(customDecoded.config.innerGap, -3.5);
  }
});

test('CS2 share code decoder rejects malformed, non-dictionary, and bad-checksum codes', () => {
  const badFormat = decodeCs2ShareCode('INVALID-CODE');
  assert.deepEqual(badFormat, { ok: false, error: 'format' });

  const badDict = decodeCs2ShareCode('CSGO-00000-11111-IIIII-ggggg-lllll');
  assert.deepEqual(badDict, { ok: false, error: 'dictionary' });

  const valid = encodeCs2ShareCode(getPresetConfig('classic-cyan'));
  const lastChar = valid[valid.length - 1];
  const replacement = lastChar === 'A' ? 'B' : 'A';
  const corrupted = valid.slice(0, -1) + replacement;
  const badChecksum = decodeCs2ShareCode(corrupted);
  assert.deepEqual(badChecksum, { ok: false, error: 'checksum' });
});

test('Valorant profile string matches format for standard, custom, and outer-error configs', () => {
  const cyan = getPresetConfig('classic-cyan');
  assert.equal(
    generateValorantCode(cyan),
    '0;P;c;5;t;1;o;0.8;0t;1;0l;5;0o;0;0a;1;0f;0;1b;0',
  );

  const customNoOutline = clampConfig({
    ...DEFAULT_CONFIG,
    colorPreset: 'custom',
    customHex: '#12ABEF',
    outlineEnabled: false,
    dotEnabled: true,
    dotSize: 2,
    dotOpacity: 1,
    outerEnabled: true,
    outerLength: 2,
    outerThickness: 2,
    outerGap: 10,
    outerOpacity: 0.5,
    movementError: true,
    firingError: true,
  });
  const valStr = generateValorantCode(customNoOutline);
  assert.ok(valStr.startsWith('0;P;c;8;u;12ABEFFF;h;0;d;1;z;2;a;1;'));
  assert.ok(valStr.includes('1t;2;1l;4;1o;10;1a;0.5;1m;1;1f;1'));
});

test('SVG overlay output is valid standalone XML without title or dir attributes', () => {
  const svg = generateSvgOverlay(getPresetConfig('classic-cyan'), 128);
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"'));
  assert.ok(svg.endsWith('</svg>'));
  assert.equal(svg.includes('<title'), false);
  assert.equal(svg.includes('dir='), false);
  assert.equal(svg.includes('<rect '), true);
  assert.equal((svg.match(/<rect /g) ?? []).length, 8); // 4 outline rects + 4 fill rects

  const file = buildExportFileContent(getPresetConfig('classic-cyan'), 'svg');
  assert.equal(file.filename, 'crosshair-overlay.svg');
  assert.equal(file.mimeType, 'image/svg+xml');
});

test('contrast analyzer verifies worked example and flags yellow without outline on Dust/Sky', () => {
  assert.equal(getContrastRatio('#FFFFFF', '#000000'), 21);
  assert.equal(Math.round(getRelativeLuminance('#FFFFFF') * 100), 100);
  assert.equal(Math.round(getRelativeLuminance('#000000') * 100), 0);

  const cyan = getPresetConfig('classic-cyan');
  assert.equal(encodeCs2ShareCode(cyan), 'CSGO-OLBXY-VdEhR-435Hx-r5DUn-KMk9Q');
  const cyanResults = analyzeContrastAllMaps(cyan);
  assert.equal(cyanResults.length, BACKDROPS.length);
  const cyanDust = cyanResults.find((r) => r.backdropId === 'dust');
  assert.ok(cyanDust);
  assert.equal(cyanDust.fillRatio, 1.43);
  assert.equal(cyanDust.effectiveRatio, 7.84);
  assert.equal(cyanDust.warning, false);

  const yellowNoOutline = clampConfig({
    ...DEFAULT_CONFIG,
    colorPreset: 'yellow',
    outlineEnabled: false,
    opacity: 1,
  });
  const yellowResults = analyzeContrastAllMaps(yellowNoOutline);
  const yellowDust = yellowResults.find((r) => r.backdropId === 'dust');
  const yellowSky = yellowResults.find((r) => r.backdropId === 'sky');
  assert.ok(yellowDust && yellowSky);
  assert.equal(yellowDust.fillRatio, 1.67);
  assert.equal(yellowDust.score, 20);
  assert.equal(yellowDust.warning, true);
  assert.equal(yellowSky.fillRatio, 1.05);
  assert.equal(yellowSky.warning, true);

  const whiteHighContrast = getPresetConfig('high-contrast-white');
  const whiteResults = analyzeContrastAllMaps(whiteHighContrast);
  assert.equal(whiteResults.some((r) => r.warning), false);
});

test('hex color validation and normalization handle valid and invalid values', () => {
  assert.equal(isValidHexColor('#00ffaa'), true);
  assert.equal(isValidHexColor('#12345'), false);
  assert.equal(isValidHexColor('GGGGGG'), false);
  assert.equal(normalizeHexColor('00ffaa'), '#00FFAA');
  assert.equal(normalizeHexColor('bad-hex', '#abcdef'), '#ABCDEF');
});
