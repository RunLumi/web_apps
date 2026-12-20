import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_BACKDROP,
  DEFAULT_BG,
  DEFAULT_FG,
  SAMPLE_PRESETS,
  analyzeContrast,
  apcaContrast,
  buildAuditReport,
  classifyApca,
  compositeOver,
  evaluateThresholds,
  hslToRgb,
  parseColor,
  rgbToHex,
  rgbToHsl,
  rgbToOklch,
  suggestForegroundFix,
  wcagGrade,
} from '../src/apps/wcag-contrast-checker/contrast.ts';

describe('color parsing (#hex, rgb/rgba, hsl/hsla)', () => {
  it('parses #RGB, #RGBA, #RRGGBB, #RRGGBBAA, and bare hex', () => {
    const short = parseColor('#F0A');
    if (!short.ok) assert.fail(short.error);
    assert.equal(rgbToHex(short.value), '#ff00aa');
    assert.equal(short.value.a, 1);

    const shortAlpha = parseColor('#0008');
    if (!shortAlpha.ok) assert.fail(shortAlpha.error);
    assert.equal(rgbToHex(shortAlpha.value), '#000000');
    assert.ok(Math.abs(shortAlpha.value.a - 0x88 / 255) < 1e-6);

    const full = parseColor('  3B82F6 ');
    if (!full.ok) assert.fail(full.error);
    assert.equal(rgbToHex(full.value), '#3b82f6');
    assert.equal(full.value.a, 1);

    const fullAlpha = parseColor('#ff000080');
    if (!fullAlpha.ok) assert.fail(fullAlpha.error);
    assert.equal(rgbToHex(fullAlpha.value), '#ff0000');
    assert.ok(Math.abs(fullAlpha.value.a - 0x80 / 255) < 1e-6);
  });

  it('parses rgb(), rgba(), percent rgb, and CSS4 slash alpha syntax', () => {
    const rgb = parseColor('rgb(59, 130, 246)');
    if (!rgb.ok) assert.fail(rgb.error);
    assert.equal(rgbToHex(rgb.value), '#3b82f6');
    assert.equal(rgb.value.a, 1);

    const rgba = parseColor('rgba(0, 0, 0, 0.5)');
    if (!rgba.ok) assert.fail(rgba.error);
    assert.equal(rgbToHex(rgba.value), '#000000');
    assert.equal(rgba.value.a, 0.5);

    const slash = parseColor('rgb(255 255 255 / 25%)');
    if (!slash.ok) assert.fail(slash.error);
    assert.equal(rgbToHex(slash.value), '#ffffff');
    assert.equal(slash.value.a, 0.25);

    const pct = parseColor('rgb(100%, 0%, 50%)');
    if (!pct.ok) assert.fail(pct.error);
    assert.equal(rgbToHex(pct.value), '#ff0080');
  });

  it('parses hsl(), hsla(), and hue units', () => {
    const red = parseColor('hsl(0, 100%, 50%)');
    if (!red.ok) assert.fail(red.error);
    assert.equal(rgbToHex(red.value), '#ff0000');

    const blue = parseColor('hsla(240deg 100% 50% / 0.8)');
    if (!blue.ok) assert.fail(blue.error);
    assert.equal(rgbToHex(blue.value), '#0000ff');
    assert.equal(blue.value.a, 0.8);

    const greenTurn = parseColor('hsl(0.333333turn, 100%, 50%)');
    if (!greenTurn.ok) assert.fail(greenTurn.error);
    assert.equal(rgbToHex(greenTurn.value), '#00ff00');
  });

  it('rejects malformed or out-of-range color strings', () => {
    const invalid = [
      '',
      '   ',
      '#12',
      '#12345',
      '#1234567',
      '#gggggg',
      'rgb(256, 0, 0)',
      'rgb(-1, 0, 0)',
      'rgb(100%, 0, 0)',
      'rgba(0, 0, 0, 1.5)',
      'hsl(120, 50, 50%)',
      'hsl(120, 120%, 50%)',
      'hsl(120, 50%, 50% / -0.1)',
      'rebeccapurple',
    ];
    for (const raw of invalid) {
      const res = parseColor(raw);
      assert.equal(res.ok, false, `Expected ${JSON.stringify(raw)} to fail`);
      if (!res.ok) assert.equal(res.error, 'INVALID_COLOR');
    }
  });

  it('round-trips rgb <-> hsl accurately', () => {
    const samples = ['#3b82f6', '#0f766e', '#d97706', '#e11d48', '#808080', '#000000', '#ffffff'];
    for (const hex of samples) {
      const parsed = parseColor(hex);
      if (!parsed.ok) assert.fail(parsed.error);
      const hsl = rgbToHsl(parsed.value);
      const back = hslToRgb(hsl);
      assert.equal(rgbToHex(back), hex);
    }
  });
});

describe('WCAG 2.1 contrast & alpha compositing', () => {
  it('computes 21:1 for black/white and 1:1 for identical colors', () => {
    const bw = analyzeContrast('#000000', '#ffffff');
    if (!bw.ok) assert.fail(bw.error);
    assert.ok(Math.abs(bw.value.ratio - 21) < 1e-9);
    assert.equal(bw.value.grade, 'AAA');
    assert.ok(bw.value.thresholds.every((t) => t.pass));

    const wb = analyzeContrast('#ffffff', '#000000');
    if (!wb.ok) assert.fail(wb.error);
    assert.ok(Math.abs(wb.value.ratio - 21) < 1e-9);
    assert.equal(wb.value.grade, 'AAA');

    const same = analyzeContrast('#3b82f6', '#3b82f6');
    if (!same.ok) assert.fail(same.error);
    assert.equal(same.value.ratio, 1);
    assert.equal(same.value.grade, 'FAIL');
    assert.ok(same.value.thresholds.every((t) => !t.pass));
  });

  it('composites 50% black on white to #808080 (~3.95:1)', () => {
    const viaSlider = analyzeContrast('#000000', '#ffffff', 50, '#ffffff');
    if (!viaSlider.ok) assert.fail(viaSlider.error);
    assert.equal(viaSlider.value.effectiveFgHex, '#808080');
    assert.ok(
      Math.abs(viaSlider.value.ratio - 3.9494) < 0.01,
      `Expected ~3.95:1, got ${viaSlider.value.ratio}`,
    );
    assert.equal(viaSlider.value.grade, 'AA-large');

    const viaRgba = analyzeContrast('rgba(0, 0, 0, 0.5)', '#ffffff', 100, '#ffffff');
    if (!viaRgba.ok) assert.fail(viaRgba.error);
    assert.equal(viaRgba.value.effectiveFgHex, '#808080');
    assert.ok(Math.abs(viaRgba.value.ratio - viaSlider.value.ratio) < 1e-9);
  });

  it('composites translucent background over page backdrop first', () => {
    // 50% black bg over white backdrop = #808080 effective bg
    const res = analyzeContrast('#ffffff', 'rgba(0, 0, 0, 0.5)', 100, '#ffffff');
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.effectiveBgHex, '#808080');
    assert.equal(res.value.effectiveFgHex, '#ffffff');
    assert.ok(Math.abs(res.value.ratio - 3.9494) < 0.01);

    const mixed = compositeOver({ r: 0, g: 0, b: 0 }, 0.5, { r: 1, g: 1, b: 1 });
    assert.equal(rgbToHex(mixed), '#808080');
  });

  it('matches the worked example (#3b82f6 on #ffffff)', () => {
    const ex = analyzeContrast(DEFAULT_FG, DEFAULT_BG, 100, DEFAULT_BACKDROP);
    if (!ex.ok) assert.fail(ex.error);
    assert.equal(ex.value.ratio.toFixed(2), '3.68');
    assert.equal(ex.value.grade, 'AA-large');
    assert.equal(ex.value.apcaLc.toFixed(1), '63.9');
    assert.equal(ex.value.apcaPolarity, 'dark-on-light');

    const byId = Object.fromEntries(ex.value.thresholds.map((t) => [t.id, t.pass]));
    assert.equal(byId.normalAa, false);
    assert.equal(byId.normalAaa, false);
    assert.equal(byId.largeAa, true);
    assert.equal(byId.largeAaa, false);
    assert.equal(byId.uiAa, true);

    assert.ok(ex.value.suggestions.aaDarker);
    assert.equal(ex.value.suggestions.aaDarker.hex, '#2c72e5');
    assert.ok(ex.value.suggestions.aaDarker.ratio >= 4.5);

    assert.ok(ex.value.suggestions.aaaDarker);
    assert.equal(ex.value.suggestions.aaaDarker.hex, '#0452c2');
    assert.ok(ex.value.suggestions.aaaDarker.ratio >= 7.0);

    assert.equal(ex.value.suggestions.aaLighter, null);
    assert.equal(ex.value.suggestions.aaaLighter, null);
  });

  it('evaluates grade and threshold boundaries accurately', () => {
    assert.equal(wcagGrade(7.0), 'AAA');
    assert.equal(wcagGrade(6.99), 'AA');
    assert.equal(wcagGrade(4.5), 'AA');
    assert.equal(wcagGrade(4.49), 'AA-large');
    assert.equal(wcagGrade(3.0), 'AA-large');
    assert.equal(wcagGrade(2.99), 'FAIL');

    const at45 = evaluateThresholds(4.5);
    assert.equal(at45.length, 5);
    assert.equal(at45.filter((t) => t.pass).length, 4);
  });
});

describe('APCA (Lc) perceptual contrast & polarity', () => {
  it('assigns positive Lc to dark-on-light and negative Lc to light-on-dark', () => {
    const bow = apcaContrast({ r: 0, g: 0, b: 0 }, { r: 1, g: 1, b: 1 });
    assert.ok(bow > 100 && bow < 110, `Expected BoW ~106, got ${bow}`);
    assert.equal(classifyApca(bow).polarity, 'dark-on-light');
    assert.equal(classifyApca(bow).rating, 'fluent');

    const wob = apcaContrast({ r: 1, g: 1, b: 1 }, { r: 0, g: 0, b: 0 });
    assert.ok(wob < -100 && wob > -115, `Expected WoB ~-108, got ${wob}`);
    assert.equal(classifyApca(wob).polarity, 'light-on-dark');
    assert.equal(classifyApca(wob).rating, 'fluent');

    const same = apcaContrast({ r: 0.5, g: 0.5, b: 0.5 }, { r: 0.5, g: 0.5, b: 0.5 });
    assert.equal(same, 0);
    assert.equal(classifyApca(same).polarity, 'neutral');
    assert.equal(classifyApca(same).rating, 'fail');
  });
});

describe('OKLCH auto-fix suggester', () => {
  it('guarantees AA/AAA target contrast while preserving hue closely', () => {
    const cases: readonly { fg: string; bg: string; dir: 'darker' | 'lighter'; target: 'aa' | 'aaa' }[] = [
      { fg: '#3b82f6', bg: '#ffffff', dir: 'darker', target: 'aa' },
      { fg: '#3b82f6', bg: '#ffffff', dir: 'darker', target: 'aaa' },
      { fg: '#f59e0b', bg: '#ffffff', dir: 'darker', target: 'aa' },
      { fg: '#64748b', bg: '#0f172a', dir: 'lighter', target: 'aa' },
      { fg: '#64748b', bg: '#0f172a', dir: 'lighter', target: 'aaa' },
      { fg: '#7c3aed', bg: '#1e1b4b', dir: 'lighter', target: 'aa' },
    ];

    for (const c of cases) {
      const fg = parseColor(c.fg);
      const bg = parseColor(c.bg);
      if (!fg.ok || !bg.ok) assert.fail('Invalid test color');
      const fix = suggestForegroundFix(fg.value, bg.value, c.target, c.dir);
      assert.ok(fix, `Expected a fix for ${c.fg} on ${c.bg} (${c.dir} ${c.target})`);
      const required = c.target === 'aaa' ? 7.0 : 4.5;
      assert.ok(fix.ratio >= required, `Expected >= ${required}, got ${fix.ratio}`);

      // Independently re-score the suggested hex color
      const recheck = analyzeContrast(fix.hex, c.bg);
      if (!recheck.ok) assert.fail(recheck.error);
      assert.ok(recheck.value.ratio >= required);

      const origHue = rgbToOklch(fg.value).h;
      const fixHue = rgbToOklch(recheck.value.effectiveFgRgb).h;
      const hueDiff = Math.min(Math.abs(origHue - fixHue), 360 - Math.abs(origHue - fixHue));
      assert.ok(hueDiff < 15, `Hue drifted by ${hueDiff.toFixed(1)}° for ${c.fg} -> ${fix.hex}`);
    }
  });

  it('marks already-passing colors as unchanged and impossible directions as null', () => {
    const fg = parseColor('#000000');
    const bg = parseColor('#ffffff');
    if (!fg.ok || !bg.ok) assert.fail('Invalid color');

    const already = suggestForegroundFix(fg.value, bg.value, 'aaa', 'darker');
    assert.ok(already);
    assert.equal(already.changed, false);
    assert.equal(already.hex, '#000000');

    const midGray = parseColor('#808080');
    if (!midGray.ok) assert.fail('Invalid color');
    assert.equal(suggestForegroundFix(midGray.value, bg.value, 'aa', 'lighter'), null);
  });
});

describe('presets & audit report', () => {
  it('analyzes all sample presets cleanly and generates a non-empty audit report', () => {
    for (const preset of SAMPLE_PRESETS) {
      const res = analyzeContrast(preset.fg, preset.bg, preset.opacity, preset.backdrop);
      assert.equal(res.ok, true, `Preset ${preset.id} failed`);
    }

    const analysis = analyzeContrast('#3b82f6', '#ffffff', 100, '#ffffff');
    if (!analysis.ok) assert.fail(analysis.error);

    const report = buildAuditReport(analysis.value, '#3b82f6', '#ffffff', {
      title: 'WCAG & APCA Contrast Audit',
      foreground: 'Foreground',
      background: 'Background',
      backdrop: 'Backdrop',
      opacity: 'Opacity',
      effectiveFg: 'Effective FG',
      effectiveBg: 'Effective BG',
      wcagRatio: 'WCAG 2.1',
      wcagGrade: 'Grade',
      apcaLabel: 'APCA',
      luminance: 'Luminance',
      thresholdsHeading: 'Thresholds',
      pass: 'Pass',
      fail: 'Fail',
      suggestionsHeading: 'Suggestions',
      none: 'Unavailable',
      alreadyPassing: 'Already passing',
      thresholdNames: {
        normalAa: 'Normal text AA',
        normalAaa: 'Normal text AAA',
        largeAa: 'Large text AA',
        largeAaa: 'Large text AAA',
        uiAa: 'UI AA',
      },
      suggestionNames: {
        aaDarker: 'Darker AA',
        aaLighter: 'Lighter AA',
        aaaDarker: 'Darker AAA',
        aaaLighter: 'Lighter AAA',
      },
    });

    assert.ok(report.includes('#3b82f6'));
    assert.ok(report.includes('3.68:1'));
    assert.ok(report.includes('Lc +63.9'));
    assert.ok(report.includes('#2c72e5'));
    assert.ok(report.includes('#0452c2'));
  });
});
