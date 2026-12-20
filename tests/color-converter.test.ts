import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HEX,
  contrastRatio,
  evaluateContrast,
  formatColor,
  generateTintsAndShades,
  oklchToRgba,
  parseColor,
  rgbaToCmyk,
  rgbaToHsl,
  rgbaToHsv,
  rgbaToOklch,
} from '../src/apps/color-converter/color.ts';

describe('color-converter parsing', () => {
  it('parses default indigo hex and outputs exact formats', () => {
    const res = parseColor(DEFAULT_HEX);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.inputFormat, 'hex');
    assert.equal(res.value.outOfGamut, false);
    assert.deepEqual(res.value.rgba, { r: 79, g: 70, b: 229, a: 1 });

    const fmt = formatColor(res.value.rgba);
    assert.equal(fmt.hex, '#4f46e5');
    assert.equal(fmt.hex6, '#4f46e5');
    assert.equal(fmt.rgb, 'rgb(79, 70, 229)');
    assert.equal(fmt.rgbModern, 'rgb(79 70 229)');
    assert.equal(fmt.hsl, 'hsl(243, 75%, 59%)');
    assert.equal(fmt.hsv, 'hsv(243, 69%, 90%)');
    assert.equal(fmt.cmyk, 'cmyk(66%, 69%, 0%, 10%)');
    assert.match(fmt.oklch, /^oklch\(0\.511 0\.230 277\.0\)$/);
  });

  it('parses 3-digit, 4-digit, 6-digit, and 8-digit hex with or without #', () => {
    const r3 = parseColor('#f0a');
    if (!r3.ok) assert.fail(r3.error);
    assert.deepEqual(r3.value.rgba, { r: 255, g: 0, b: 170, a: 1 });

    const r3bare = parseColor('0f0');
    if (!r3bare.ok) assert.fail(r3bare.error);
    assert.deepEqual(r3bare.value.rgba, { r: 0, g: 255, b: 0, a: 1 });

    const r4 = parseColor('#ff08');
    if (!r4.ok) assert.fail(r4.error);
    assert.equal(r4.value.rgba.r, 255);
    assert.equal(r4.value.rgba.g, 255);
    assert.equal(r4.value.rgba.b, 0);
    assert.ok(Math.abs(r4.value.rgba.a - 0x88 / 255) < 1e-6);

    const r8 = parseColor('4f46e580');
    if (!r8.ok) assert.fail(r8.error);
    assert.equal(r8.value.rgba.r, 79);
    assert.equal(r8.value.rgba.g, 70);
    assert.equal(r8.value.rgba.b, 229);
    assert.ok(Math.abs(r8.value.rgba.a - 0x80 / 255) < 1e-6);
    const fmt = formatColor(r8.value.rgba);
    assert.equal(fmt.hex, '#4f46e580');
  });

  it('parses rgb/rgba comma, percentage, and CSS Color 4 space syntax', () => {
    const comma = parseColor('rgb(79, 70, 229)');
    if (!comma.ok) assert.fail(comma.error);
    assert.deepEqual(comma.value.rgba, { r: 79, g: 70, b: 229, a: 1 });

    const rgbaComma = parseColor('rgba(79, 70, 229, 0.5)');
    if (!rgbaComma.ok) assert.fail(rgbaComma.error);
    assert.deepEqual(rgbaComma.value.rgba, { r: 79, g: 70, b: 229, a: 0.5 });

    const modern = parseColor('rgb(79 70 229 / 50%)');
    if (!modern.ok) assert.fail(modern.error);
    assert.deepEqual(modern.value.rgba, { r: 79, g: 70, b: 229, a: 0.5 });

    const pct = parseColor('rgb(100%, 0%, 0%)');
    if (!pct.ok) assert.fail(pct.error);
    assert.deepEqual(pct.value.rgba, { r: 255, g: 0, b: 0, a: 1 });
  });

  it('parses hsl/hsla comma and modern space syntax with angle units', () => {
    const hsl1 = parseColor('hsl(243, 75%, 59%)');
    if (!hsl1.ok) assert.fail(hsl1.error);
    assert.equal(hsl1.value.inputFormat, 'hsl');
    assert.ok(Math.abs(hsl1.value.rgba.r - 79) <= 2);
    assert.ok(Math.abs(hsl1.value.rgba.g - 70) <= 2);
    assert.ok(Math.abs(hsl1.value.rgba.b - 229) <= 2);

    const hslModern = parseColor('hsl(0.5turn 100% 50% / 0.25)');
    if (!hslModern.ok) assert.fail(hslModern.error);
    assert.deepEqual(hslModern.value.rgba, { r: 0, g: 255, b: 255, a: 0.25 });

    const hslNeg = parseColor('hsl(-120deg 100% 50%)');
    if (!hslNeg.ok) assert.fail(hslNeg.error);
    assert.deepEqual(hslNeg.value.rgba, { r: 0, g: 0, b: 255, a: 1 });
  });

  it('parses hsv/hsb syntax', () => {
    const res = parseColor('hsv(243, 69%, 90%)');
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.inputFormat, 'hsv');
    assert.ok(Math.abs(res.value.rgba.r - 79) <= 2);
    assert.ok(Math.abs(res.value.rgba.g - 70) <= 2);
    assert.ok(Math.abs(res.value.rgba.b - 229) <= 2);
  });

  it('parses oklch decimal, percentage, and alpha syntax', () => {
    const res = parseColor('oklch(0.511 0.230 277.0)');
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.inputFormat, 'oklch');
    assert.equal(res.value.outOfGamut, false);
    assert.ok(Math.abs(res.value.rgba.r - 79) <= 2);
    assert.ok(Math.abs(res.value.rgba.g - 70) <= 2);
    assert.ok(Math.abs(res.value.rgba.b - 229) <= 2);

    const pct = parseColor('oklch(51.1% 0.230 277deg / 80%)');
    if (!pct.ok) assert.fail(pct.error);
    assert.equal(pct.value.rgba.a, 0.8);
    assert.ok(Math.abs(pct.value.rgba.b - 229) <= 2);
  });

  it('parses CSS named colors case-insensitively', () => {
    const rebecca = parseColor('  RebeccaPurple ');
    if (!rebecca.ok) assert.fail(rebecca.error);
    assert.equal(rebecca.value.inputFormat, 'named');
    assert.equal(rebecca.value.matchedName, 'rebeccapurple');
    assert.equal(formatColor(rebecca.value.rgba).hex, '#663399');

    const coral = parseColor('coral');
    if (!coral.ok) assert.fail(coral.error);
    assert.equal(formatColor(coral.value.rgba).hex, '#ff7f50');
  });
});

describe('color-converter exact primitives & round-trips', () => {
  it('converts white, black, red, green, blue accurately', () => {
    const white = parseColor('#ffffff');
    if (!white.ok) assert.fail(white.error);
    assert.deepEqual(rgbaToCmyk(white.value.rgba), { c: 0, m: 0, y: 0, k: 0 });
    assert.equal(formatColor(white.value.rgba).oklch, 'oklch(1.000 0.000 0.0)');
    assert.equal(formatColor(white.value.rgba).hsl, 'hsl(0, 0%, 100%)');

    const black = parseColor('#000000');
    if (!black.ok) assert.fail(black.error);
    assert.deepEqual(rgbaToCmyk(black.value.rgba), { c: 0, m: 0, y: 0, k: 100 });
    assert.equal(formatColor(black.value.rgba).oklch, 'oklch(0.000 0.000 0.0)');
    assert.equal(formatColor(black.value.rgba).hsl, 'hsl(0, 0%, 0%)');

    const red = parseColor('#ff0000');
    if (!red.ok) assert.fail(red.error);
    assert.equal(formatColor(red.value.rgba).rgb, 'rgb(255, 0, 0)');
    assert.equal(formatColor(red.value.rgba).hsl, 'hsl(0, 100%, 50%)');
    assert.equal(formatColor(red.value.rgba).hsv, 'hsv(0, 100%, 100%)');
    assert.equal(formatColor(red.value.rgba).cmyk, 'cmyk(0%, 100%, 100%, 0%)');

    const green = parseColor('#00ff00');
    if (!green.ok) assert.fail(green.error);
    assert.equal(formatColor(green.value.rgba).hsl, 'hsl(120, 100%, 50%)');
    assert.equal(formatColor(green.value.rgba).cmyk, 'cmyk(100%, 0%, 100%, 0%)');

    const blue = parseColor('#0000ff');
    if (!blue.ok) assert.fail(blue.error);
    assert.equal(formatColor(blue.value.rgba).hsl, 'hsl(240, 100%, 50%)');
    assert.equal(formatColor(blue.value.rgba).cmyk, 'cmyk(100%, 100%, 0%, 0%)');
  });

  it('round-trips HEX -> RGB -> HSL -> OKLCH -> HEX within 1 channel step', () => {
    const samples = ['#4f46e5', '#10b981', '#f59e0b', '#f43f5e', '#64748b', '#123456'];
    for (const sample of samples) {
      const p1 = parseColor(sample);
      if (!p1.ok) assert.fail(p1.error);

      const rgbStr = formatColor(p1.value.rgba).rgb;
      const p2 = parseColor(rgbStr);
      if (!p2.ok) assert.fail(p2.error);
      assert.deepEqual(p2.value.rgba, p1.value.rgba);

      const hsl = rgbaToHsl(p2.value.rgba);
      const hslStr = `hsl(${hsl.h.toFixed(2)}, ${hsl.s.toFixed(2)}%, ${hsl.l.toFixed(2)}%)`;
      const p3 = parseColor(hslStr);
      if (!p3.ok) assert.fail(p3.error);
      assert.ok(Math.abs(p3.value.rgba.r - p1.value.rgba.r) <= 1, `R mismatch for ${sample}`);
      assert.ok(Math.abs(p3.value.rgba.g - p1.value.rgba.g) <= 1, `G mismatch for ${sample}`);
      assert.ok(Math.abs(p3.value.rgba.b - p1.value.rgba.b) <= 1, `B mismatch for ${sample}`);

      const oklch = rgbaToOklch(p3.value.rgba);
      const roundTripped = oklchToRgba(oklch);
      assert.equal(roundTripped.outOfGamut, false, `Expected in-gamut for ${sample}`);
      assert.ok(Math.abs(roundTripped.rgba.r - p1.value.rgba.r) <= 1);
      assert.ok(Math.abs(roundTripped.rgba.g - p1.value.rgba.g) <= 1);
      assert.ok(Math.abs(roundTripped.rgba.b - p1.value.rgba.b) <= 1);

      const hsv = rgbaToHsv(p1.value.rgba);
      const hsvRes = parseColor(`hsv(${hsv.h.toFixed(2)}, ${hsv.s.toFixed(2)}%, ${hsv.v.toFixed(2)}%)`);
      if (!hsvRes.ok) assert.fail(hsvRes.error);
      assert.ok(Math.abs(hsvRes.value.rgba.r - p1.value.rgba.r) <= 1);
      assert.ok(Math.abs(hsvRes.value.rgba.g - p1.value.rgba.g) <= 1);
      assert.ok(Math.abs(hsvRes.value.rgba.b - p1.value.rgba.b) <= 1);
    }
  });

  it('flags out-of-gamut OKLCH colors and gamut-maps cleanly into sRGB', () => {
    const res = parseColor('oklch(0.75 0.35 145)');
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.outOfGamut, true);
    assert.ok(res.value.rgba.r >= 0 && res.value.rgba.r <= 255);
    assert.ok(res.value.rgba.g >= 0 && res.value.rgba.g <= 255);
    assert.ok(res.value.rgba.b >= 0 && res.value.rgba.b <= 255);
    assert.ok(res.value.rgba.g > res.value.rgba.r);
  });
});

describe('color-converter WCAG contrast and tints/shades', () => {
  it('computes exact WCAG 2.1 contrast ratios', () => {
    const white = { r: 255, g: 255, b: 255, a: 1 };
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const indigo = { r: 79, g: 70, b: 229, a: 1 };

    assert.ok(Math.abs(contrastRatio(white, black) - 21) < 1e-6);
    assert.ok(Math.abs(contrastRatio(white, white) - 1) < 1e-6);

    const onWhite = evaluateContrast(indigo, white);
    assert.ok(onWhite.ratio > 6.2 && onWhite.ratio < 6.4);
    assert.equal(onWhite.level, 'AA');
    assert.equal(onWhite.aaNormal, true);
    assert.equal(onWhite.aaaNormal, false);

    const onBlack = evaluateContrast(indigo, black);
    assert.ok(onBlack.ratio > 3.3 && onBlack.ratio < 3.4);
    assert.equal(onBlack.level, 'AA_LARGE');
    assert.equal(onBlack.aaNormal, false);
    assert.equal(onBlack.aaLarge, true);

    const whiteOnBlack = evaluateContrast(white, black);
    assert.equal(whiteOnBlack.level, 'AAA');
    assert.equal(whiteOnBlack.aaaNormal, true);

    const midGray = { r: 150, g: 150, b: 150, a: 1 };
    const failWhite = evaluateContrast(midGray, white);
    assert.equal(failWhite.level, 'FAIL');
  });

  it('composites alpha foreground when calculating contrast', () => {
    const white = { r: 255, g: 255, b: 255, a: 1 };
    const translucentBlack = { r: 0, g: 0, b: 0, a: 0.5 };
    const ratio = contrastRatio(translucentBlack, white);
    assert.ok(ratio > 3.5 && ratio < 4.5);
  });

  it('generates 5 progressive tints and 5 progressive shades', () => {
    const indigo = { r: 79, g: 70, b: 229, a: 1 };
    const { tints, shades } = generateTintsAndShades(indigo);
    assert.equal(tints.length, 5);
    assert.equal(shades.length, 5);
    for (const hex of [...tints, ...shades]) {
      assert.match(hex, /^#[0-9a-f]{6}$/);
    }
    const t0 = parseColor(tints[0]);
    const t4 = parseColor(tints[4]);
    const s0 = parseColor(shades[0]);
    const s4 = parseColor(shades[4]);
    if (!t0.ok || !t4.ok || !s0.ok || !s4.ok) assert.fail('invalid tint or shade hex');
    assert.ok(t0.value.rgba.r > t4.value.rgba.r);
    assert.ok(s0.value.rgba.b > s4.value.rgba.b);
  });
});

describe('color-converter invalid inputs', () => {
  it('rejects empty, overly long, malformed, and out-of-range inputs', () => {
    const empty = parseColor('   ');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty');

    const tooLong = parseColor('a'.repeat(201));
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.equal(tooLong.error, 'tooLong');

    const badHex = parseColor('#12345');
    assert.equal(badHex.ok, false);
    if (!badHex.ok) assert.equal(badHex.error, 'invalidFormat');

    const badRgb = parseColor('rgb(300, 0, 0)');
    assert.equal(badRgb.ok, false);
    if (!badRgb.ok) assert.equal(badRgb.error, 'rgbOutOfRange');

    const badHsl = parseColor('hsl(120, 150%, 50%)');
    assert.equal(badHsl.ok, false);
    if (!badHsl.ok) assert.equal(badHsl.error, 'hslOutOfRange');

    const badOklch = parseColor('oklch(1.5 0.1 200)');
    assert.equal(badOklch.ok, false);
    if (!badOklch.ok) assert.equal(badOklch.error, 'oklchOutOfRange');

    const badAlpha = parseColor('rgb(10 20 30 / 1.5)');
    assert.equal(badAlpha.ok, false);
    if (!badAlpha.ok) assert.equal(badAlpha.error, 'alphaOutOfRange');

    const unknownWord = parseColor('notacolor');
    assert.equal(unknownWord.ok, false);
    if (!unknownWord.ok) assert.equal(unknownWord.error, 'invalidFormat');
  });
});
