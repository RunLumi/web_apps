import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_INPUT_LENGTH,
  MAX_ZALGO_INTENSITY,
  STYLE_DEFINITIONS,
  applyZalgo,
  destyleText,
  generateAllStyles,
  getTextStats,
  inspectCodePoints,
  splitGraphemes,
  transformText,
} from '../src/apps/unicode-text-styler-reverser/styler.ts';

test('grapheme-safe reversal preserves Vietnamese NFC/NFD diacritics and emoji ZWJ sequences', () => {
  const vnNfc = 'tiếng Việt';
  assert.equal(splitGraphemes(vnNfc).length, 10);
  assert.equal(transformText(vnNfc, 'reverse-chars'), 'tệiV gnếit');

  const vnNfd = vnNfc.normalize('NFD');
  const reversedNfd = transformText(vnNfd, 'reverse-chars');
  assert.equal(reversedNfd.normalize('NFC'), 'tệiV gnếit');
  assert.equal(splitGraphemes(reversedNfd).length, 10);

  const emojiSeq = 'A👩‍💻B🇻🇳C👍🏽D👨‍👩‍👧‍👦';
  assert.deepEqual(splitGraphemes(emojiSeq), ['A', '👩‍💻', 'B', '🇻🇳', 'C', '👍🏽', 'D', '👨‍👩‍👧‍👦']);
  assert.equal(transformText(emojiSeq, 'reverse-chars'), '👨‍👩‍👧‍👦D👍🏽C🇻🇳B👩‍💻A');
});

test('word, each-word, and line reversals preserve whitespace structure', () => {
  assert.equal(transformText('Hello world from Lumi', 'reverse-words'), 'Lumi from world Hello');
  assert.equal(transformText('  one  two\nthree four', 'reverse-words'), '  two  one\nfour three');
  assert.equal(transformText('tiếng Việt đẹp', 'reverse-each-word'), 'gnếit tệiV pẹđ');
  assert.equal(transformText('line 1\nline 2\nline 3', 'reverse-lines'), 'line 3\nline 2\nline 1');
});

test('upside-down flip, keep-order, and mirror lookalike transform accurately', () => {
  const flipped = transformText('hello!', 'upside-down-flip');
  const kept = transformText('hello!', 'upside-down-keep');
  assert.equal(flipped, '¡ollǝɥ');
  assert.equal(kept, 'ɥǝllo¡');
  assert.equal(splitGraphemes(kept).reverse().join(''), flipped);

  const mirrored = transformText('Ab(c)', 'mirror');
  assert.equal(mirrored, '(ɔ)dA');
});

test('exact BMP exceptions for Italic, Script, Fraktur, and Double-Struck match Unicode standard', () => {
  // Italic h = Planck constant U+210E
  assert.equal(transformText('h', 'italic').codePointAt(0), 0x210e);
  assert.equal(transformText('h', 'italic'), 'ℎ');

  // Script exceptions
  const scriptExpected: Record<string, number> = {
    B: 0x212c,
    E: 0x2130,
    F: 0x2131,
    H: 0x210b,
    I: 0x2110,
    L: 0x2112,
    M: 0x2133,
    R: 0x211b,
    e: 0x212f,
    g: 0x210a,
    o: 0x2134,
  };
  for (const [plain, cp] of Object.entries(scriptExpected)) {
    assert.equal(transformText(plain, 'script').codePointAt(0), cp, `script ${plain}`);
  }

  // Fraktur exceptions
  const frakturExpected: Record<string, number> = {
    C: 0x212d,
    H: 0x210c,
    I: 0x2111,
    R: 0x211c,
    Z: 0x2128,
  };
  for (const [plain, cp] of Object.entries(frakturExpected)) {
    assert.equal(transformText(plain, 'fraktur').codePointAt(0), cp, `fraktur ${plain}`);
  }

  // Double-Struck exceptions: ℂ, ℍ, ℕ, ℙ, ℚ, ℝ, ℤ
  const doubleExpected: Record<string, number> = {
    C: 0x2102,
    H: 0x210d,
    N: 0x2115,
    P: 0x2119,
    Q: 0x211a,
    R: 0x211d,
    Z: 0x2124,
  };
  for (const [plain, cp] of Object.entries(doubleExpected)) {
    assert.equal(transformText(plain, 'double-struck').codePointAt(0), cp, `double-struck ${plain}`);
  }
  assert.equal(transformText('CHNPQRZ', 'double-struck'), 'ℂℍℕℙℚℝℤ');
});

test('all Unicode math and decorative fonts round-trip cleanly through destyleText', () => {
  const sample = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const alphaOnly = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

  const roundTripFull = [
    'bold',
    'double-struck',
    'sans',
    'sans-bold',
    'mono',
    'fullwidth',
    'circled',
  ] as const;

  for (const style of roundTripFull) {
    const styled = transformText(sample, style);
    assert.notEqual(styled, sample, `${style} should alter text`);
    const destyled = destyleText(styled);
    assert.equal(destyled.output, sample, `${style} should round-trip`);
    assert.equal(destyled.replacedCount, sample.length);
  }

  const roundTripAlpha = [
    'italic',
    'bold-italic',
    'script',
    'bold-script',
    'fraktur',
    'bold-fraktur',
    'sans-italic',
    'sans-bold-italic',
  ] as const;

  for (const style of roundTripAlpha) {
    const styled = transformText(alphaOnly, style);
    const destyled = destyleText(styled);
    assert.equal(destyled.output, alphaOnly, `${style} should round-trip alpha`);
  }

  // Worked example from locales/en.json & locales/vi.json
  const worked = destyleText('𝐇𝐞𝐥𝐥𝐨 𝐖𝐨𝐫𝐥𝐝');
  assert.equal(worked.output, 'Hello World');
  assert.equal(worked.replacedCount, 10);
  assert.equal(worked.removedMarksCount, 0);

  // Squared maps to uppercase ASCII
  assert.equal(destyleText(transformText('Abc', 'squared')).output, 'ABC');

  // Fullwidth punctuation & ideographic space
  assert.equal(destyleText(transformText('Hi 2026!', 'fullwidth')).output, 'Hi 2026!');

  // Overlays stripped cleanly
  for (const style of ['strikethrough', 'underline', 'double-underline', 'slash-through'] as const) {
    const res = destyleText(transformText('Hello', style));
    assert.equal(res.output, 'Hello');
    assert.equal(res.removedMarksCount, 5);
  }

  // Small caps
  assert.equal(destyleText(transformText('Hello world', 'small-caps')).output, 'Hello world');

  // Vietnamese diacritics (NFC and NFD) MUST NOT be stripped by destyleText
  const vnNfc = 'tiếng Việt đẹp lắm';
  assert.equal(destyleText(vnNfc).output, vnNfc);
  assert.equal(destyleText(vnNfc).removedMarksCount, 0);

  const vnNfd = vnNfc.normalize('NFD');
  assert.equal(destyleText(vnNfd).output, vnNfd);
  assert.equal(destyleText(vnNfd).removedMarksCount, 0);
});

test('deterministic zalgo is reproducible, clamped, bounded, and cleanly de-styled', () => {
  assert.equal(applyZalgo('Hello', 0, 123), 'Hello');
  assert.equal(applyZalgo('Hello', -5, 123), 'Hello');

  const a = applyZalgo('Hello', 4, 2026);
  const b = applyZalgo('Hello', 4, 2026);
  const c = applyZalgo('Hello', 4, 9999);
  assert.equal(a, b);
  assert.notEqual(a, c);

  // Even extreme input intensity clamps to MAX_ZALGO_INTENSITY (10).
  const clamped = applyZalgo('A', 999, 42);
  const atMax = applyZalgo('A', MAX_ZALGO_INTENSITY, 42);
  assert.equal(clamped, atMax);
  // 1 base char + up to 10 up + 2 mid + 10 down = max 23 code points
  const cpCount = Array.from(clamped).length;
  assert.ok(cpCount >= 3 && cpCount <= 23, `unexpected zalgo length ${cpCount}`);

  // High-intensity zalgo de-styles back cleanly
  const heavy = applyZalgo('Hello', 6, 777);
  const cleaned = destyleText(heavy);
  assert.equal(cleaned.output, 'Hello');
  assert.ok(cleaned.removedMarksCount > 0);
});

test('morse code and generateAllStyles cover all style definitions', () => {
  assert.equal(transformText('SOS 2026', 'morse'), '... --- ... / ..--- ----- ..--- -....');
  const all = generateAllStyles('Hi', { zalgoIntensity: 2, zalgoSeed: 10 });
  assert.equal(all.length, STYLE_DEFINITIONS.length);
  assert.ok(all.length >= 25);
  for (const item of all) {
    assert.ok(item.output.length > 0, `${item.id} produced empty output`);
  }
});

test('text stats, accessibility risk classification, and code-point inspector work accurately', () => {
  const plain = getTextStats('Hello');
  assert.equal(plain.graphemes, 5);
  assert.equal(plain.codePoints, 5);
  assert.equal(plain.utf16Units, 5);
  assert.equal(plain.utf8Bytes, 5);
  assert.equal(plain.accessibilityRisk, 'none');
  assert.equal(plain.accessibilityFraction, 0);

  const styled = getTextStats('𝐇𝐞𝐥𝐥𝐨');
  assert.equal(styled.graphemes, 5);
  assert.equal(styled.codePoints, 5);
  assert.equal(styled.utf16Units, 10); // SMP surrogate pairs
  assert.equal(styled.utf8Bytes, 20); // 4 UTF-8 bytes each
  assert.equal(styled.styledMathCount, 5);
  assert.equal(styled.accessibilityRisk, 'high');
  assert.equal(styled.accessibilityFraction, 1);

  const caution = getTextStats('Hello 𝐇');
  assert.equal(caution.accessibilityRisk, 'caution');

  const inspected = inspectCodePoints('h' + transformText('h', 'italic') + transformText('R', 'double-struck'));
  assert.equal(inspected[0].kind, 'ascii');
  assert.equal(inspected[0].hex, 'U+0068');
  assert.equal(inspected[1].kind, 'bmp-exception');
  assert.equal(inspected[1].hex, 'U+210E');
  assert.equal(inspected[1].isBmp, true);
  assert.equal(inspected[2].kind, 'bmp-exception');
  assert.equal(inspected[2].hex, 'U+211D');
  assert.equal(inspected[2].isBmp, true);

  const smpInspected = inspectCodePoints(transformText('H', 'bold'));
  assert.equal(smpInspected[0].kind, 'styled-math');
  assert.equal(smpInspected[0].isBmp, false);
  assert.equal(smpInspected[0].hex, 'U+1D407');
});

test('enforce MAX_INPUT_LENGTH boundary with RangeError', () => {
  const over = 'a'.repeat(MAX_INPUT_LENGTH + 1);
  assert.throws(() => transformText(over, 'bold'), RangeError);
  assert.throws(() => generateAllStyles(over), RangeError);
  assert.throws(() => destyleText(over), RangeError);
  assert.equal(transformText('a'.repeat(MAX_INPUT_LENGTH), 'reverse-chars').length, MAX_INPUT_LENGTH);
});
