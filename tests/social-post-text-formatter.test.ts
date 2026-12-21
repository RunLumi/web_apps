import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BRAILLE_BLANK,
  DIVIDER_HAIRLINE,
  INSTAGRAM_BIO_LIMIT,
  INSTAGRAM_CAPTION_LIMIT,
  INSTAGRAM_FOLD,
  INSTAGRAM_HASHTAG_LIMIT,
  LINKEDIN_CHAR_LIMIT,
  LINKEDIN_DESKTOP_FOLD,
  LINKEDIN_MOBILE_FOLD,
  MAX_INPUT_LENGTH,
  NUMBER_EMOJIS,
  X_URL_WEIGHT,
  X_WEIGHTED_LIMIT,
  analyzeAccessibility,
  applyBrailleSpacers,
  applyNumberedEmojisToRange,
  applyStyleToRange,
  computeInstagramPreview,
  computeLinkedInPreview,
  computeXPreview,
  countCodePoints,
  extractHashtags,
  insertDividerAtRange,
  removeBrailleSpacers,
  stripToPlain,
  toggleBulletOnRange,
  transformText,
} from '../src/apps/social-post-text-formatter/socialFormat.ts';

test('worked example metrics match documented en/vi copy exactly', () => {
  const bold = transformText('Ship faster.', 'bold-sans');
  assert.equal(bold.text, '𝗦𝗵𝗶𝗽 𝗳𝗮𝘀𝘁𝗲𝗿.');
  assert.equal(bold.changedCount, 10);
  assert.equal(countCodePoints(bold.text), 12);
  assert.equal(bold.text.length, 22);
  assert.equal(computeXPreview(bold.text).weightedChars, 22);
  assert.equal(computeXPreview(bold.text).doubleWeightCount, 10);

  const italicHi = transformText('hi', 'italic-serif').text;
  assert.equal(italicHi, '\u210e\u{1d456}');

  const scriptBeFree = transformText('Be Free', 'script').text;
  assert.equal(scriptBeFree, '\u212c\u212f \u2131\u{1d4c7}\u212f\u212f');

  const reverted = stripToPlain(`${bold.text} ${italicHi} ${scriptBeFree}`);
  assert.equal(reverted.text, 'Ship faster. hi Be Free');
});

test('all 7 Unicode styles transform ASCII and round-trip cleanly back to plain', () => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';

  const alphaStyles = [
    'bold-sans',
    'bold-serif',
    'italic-sans',
    'italic-serif',
    'bold-italic',
    'monospace',
    'script',
  ] as const;

  for (const style of alphaStyles) {
    const styled = transformText(alphabet, style);
    assert.equal(countCodePoints(styled.text), 52);
    assert.equal(styled.changedCount, 52);
    const back = stripToPlain(styled.text);
    assert.equal(back.text, alphabet, `Round-trip failed for ${style}`);
    assert.equal(back.replacedCount, 52);
  }

  for (const digitStyle of ['bold-sans', 'bold-serif', 'monospace'] as const) {
    const styledDigits = transformText(digits, digitStyle);
    assert.equal(countCodePoints(styledDigits.text), 10);
    assert.equal(stripToPlain(styledDigits.text).text, digits);
  }
});

test('exact BMP Letterlike exceptions for Italic Serif and Script', () => {
  const scriptExceptions: Readonly<Record<string, number>> = {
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

  for (const [ch, expectedCp] of Object.entries(scriptExceptions)) {
    const out = transformText(ch, 'script').text;
    assert.equal(out.codePointAt(0), expectedCp, `Script exception mismatch for ${ch}`);
    assert.equal(stripToPlain(out).text, ch);
  }

  assert.equal(transformText('h', 'italic-serif').text.codePointAt(0), 0x210e);
  assert.equal(stripToPlain('\u210e').text, 'h');
});

test('stripToPlain normalizes extra Math blocks, fullwidth ASCII, and Braille blanks', () => {
  const mixed = `ℂℍℕℙℚℝℤ ℭℌℑℜℨ Ｈｅｌｌｏ${BRAILLE_BLANK}123`;
  const res = stripToPlain(mixed, { removeBrailleSpacers: true });
  assert.equal(res.text, 'CHNPQRZ CHIRZ Hello123');
  assert.equal(res.removedSpacers, 1);

  const keepSpacer = stripToPlain(`A${BRAILLE_BLANK}B`, { removeBrailleSpacers: false });
  assert.equal(keepSpacer.text, `A${BRAILLE_BLANK}B`);
  assert.equal(keepSpacer.removedSpacers, 0);
});

test('Vietnamese diacritics and emojis stay untouched during styling', () => {
  const input = 'Tiếng Việt đẹp 🚀 👩‍💻';
  const styled = transformText(input, 'bold-sans').text;
  assert.ok(styled.includes('ế'));
  assert.ok(styled.includes('ệ'));
  assert.ok(styled.includes('đ'));
  assert.ok(styled.includes('🚀'));
  assert.ok(styled.includes('👩‍💻'));
  assert.equal(stripToPlain(styled).text, input);
});

test('switching styles directly on already-styled text works without double-encoding', () => {
  const bold = transformText('Launch', 'bold-sans').text;
  const switched = applyStyleToRange(bold, 0, bold.length, 'italic-serif');
  assert.equal(switched.text, transformText('Launch', 'italic-serif').text);
  assert.equal(switched.selectionStart, 0);
  assert.equal(switched.selectionEnd, switched.text.length);
});

test('applyStyleToRange styles selection or expands collapsed cursor to whole line', () => {
  const text = 'First hook line\nSecond body line';
  // Collapsed cursor inside line 1
  const lineRes = applyStyleToRange(text, 4, 4, 'bold-sans');
  assert.equal(
    lineRes.text,
    `${transformText('First hook line', 'bold-sans').text}\nSecond body line`,
  );

  // Explicit selection on "body"
  const start = text.indexOf('body');
  const selRes = applyStyleToRange(text, start, start + 4, 'monospace');
  assert.equal(
    selRes.text,
    `First hook line\nSecond ${transformText('body', 'monospace').text} line`,
  );
  assert.equal(selRes.selectionStart, start);
  assert.equal(selRes.selectionEnd, start + transformText('body', 'monospace').text.length);
});

test('bullets toggle on, swap cleanly, toggle off, and skip blank lines', () => {
  const text = 'Alpha\n\nBeta';
  const arrowed = toggleBulletOnRange(text, 0, text.length, 'arrow');
  assert.equal(arrowed.text, '→ Alpha\n\n→ Beta');
  assert.equal(arrowed.changedCount, 2);

  const swapped = toggleBulletOnRange(arrowed.text, 0, arrowed.text.length, 'check');
  assert.equal(swapped.text, '✓ Alpha\n\n✓ Beta');

  const removed = toggleBulletOnRange(swapped.text, 0, swapped.text.length, 'check');
  assert.equal(removed.text, 'Alpha\n\nBeta');

  const emptyLine = toggleBulletOnRange('', 0, 0, 'sparkle');
  assert.equal(emptyLine.text, '✦ ');
});

test('numbered emojis number 1..5+, replace bullets, and toggle off', () => {
  const lines = ['• One', 'Two', 'Three', 'Four', 'Five', 'Six'].join('\n');
  const numbered = applyNumberedEmojisToRange(lines, 0, lines.length);
  const parts = numbered.text.split('\n');
  assert.equal(parts[0], `${NUMBER_EMOJIS[0]} One`);
  assert.equal(parts[4], `${NUMBER_EMOJIS[4]} Five`);
  assert.equal(parts[5], `${NUMBER_EMOJIS[5]} Six`);

  const undone = applyNumberedEmojisToRange(numbered.text, 0, numbered.text.length);
  assert.equal(undone.text, 'One\nTwo\nThree\nFour\nFive\nSix');
});

test('numbered emojis fall back cleanly beyond 10 items', () => {
  const lines = Array.from({ length: 11 }, (_, i) => `Item ${i + 1}`).join('\n');
  const numbered = applyNumberedEmojisToRange(lines, 0, lines.length).text.split('\n');
  assert.equal(numbered[9], `${NUMBER_EMOJIS[9]} Item 10`);
  assert.equal(numbered[10], '11. Item 11');
});

test('divider insertion pads newlines neatly without doubling', () => {
  const mid = insertDividerAtRange('Top\nBottom', 3, 3, 'hairline');
  assert.equal(mid.text, `Top\n${DIVIDER_HAIRLINE}\nBottom`);

  const fresh = insertDividerAtRange('', 0, 0, 'hairline');
  assert.equal(fresh.text, DIVIDER_HAIRLINE);
});

test('Braille blank spacer fix converts interior blank lines and reverses cleanly', () => {
  const raw = 'Intro\n\nBody paragraph\n   \nCTA';
  const spaced = applyBrailleSpacers(raw);
  assert.equal(spaced.spacerLines, 2);
  assert.equal(spaced.text, `Intro\n${BRAILLE_BLANK}\nBody paragraph\n${BRAILLE_BLANK}\nCTA`);

  const edgeBlank = applyBrailleSpacers('\nOnly one\n');
  assert.equal(edgeBlank.spacerLines, 0);
  assert.equal(edgeBlank.text, '\nOnly one\n');

  const restored = removeBrailleSpacers(spaced.text);
  assert.equal(restored.removedLines, 2);
  assert.equal(restored.text, 'Intro\n\nBody paragraph\n\nCTA');
});

test('LinkedIn preview fold cutoffs and character limits', () => {
  const shortPost = 'Sharp opening hook.\nSecond line.';
  const shortLi = computeLinkedInPreview(shortPost);
  assert.equal(shortLi.mobile.isTruncated, false);
  assert.equal(shortLi.desktop.isTruncated, false);
  assert.equal(shortLi.hookFitsMobile, true);
  assert.equal(shortLi.hookFitsDesktop, true);

  const longPost = 'a'.repeat(250);
  const longLi = computeLinkedInPreview(longPost);
  assert.equal(longLi.mobile.isTruncated, true);
  assert.equal(countCodePoints(longLi.mobile.before), LINKEDIN_MOBILE_FOLD);
  assert.equal(longLi.desktop.isTruncated, true);
  assert.equal(countCodePoints(longLi.desktop.before), LINKEDIN_DESKTOP_FOLD);
  assert.equal(longLi.overLimit, false);
  assert.equal(longLi.remaining, LINKEDIN_CHAR_LIMIT - 250);

  const over = computeLinkedInPreview('x'.repeat(LINKEDIN_CHAR_LIMIT + 5));
  assert.equal(over.overLimit, true);
  assert.equal(over.remaining, -5);
});

test('Instagram preview fold, bio/caption limits, and hashtag extraction', () => {
  const caption =
    'A'.repeat(INSTAGRAM_FOLD + 10) + '\n\n#Growth #growth #LinkedInVN #Design_2026';
  const ig = computeInstagramPreview(caption);
  assert.equal(ig.fold.isTruncated, true);
  assert.equal(countCodePoints(ig.fold.before), INSTAGRAM_FOLD);
  assert.equal(ig.bioOverLimit, true);
  assert.equal(ig.bioLimit, INSTAGRAM_BIO_LIMIT);
  assert.equal(ig.captionOverLimit, false);
  assert.equal(ig.captionLimit, INSTAGRAM_CAPTION_LIMIT);
  assert.equal(ig.hashtagCount, 4);
  assert.equal(ig.uniqueHashtagCount, 3);
  assert.equal(ig.hashtagOverLimit, false);
  assert.equal(ig.blankLinesCount, 1);

  const tags = Array.from({ length: INSTAGRAM_HASHTAG_LIMIT + 1 }, (_, i) => `#t${i}`).join(' ');
  const tooMany = computeInstagramPreview(tags);
  assert.equal(tooMany.hashtagOverLimit, true);
  assert.deepEqual(extractHashtags('Check foo#bar (#ok), #XinChào!'), ['#ok', '#XinChào']);
});

test('X weighted character counter applies URL 23-unit rule and 2x weight to math/emoji/Braille', () => {
  const urlPost = 'Read https://runlumi.app/very/long/guide/path.';
  const xUrl = computeXPreview(urlPost);
  // "Read " (5) + URL (23) + "." (1) = 29
  assert.equal(xUrl.urlCount, 1);
  assert.equal(xUrl.weightedChars, 5 + X_URL_WEIGHT + 1);

  const boldEmoji = transformText('Hi', 'bold-sans').text + '🚀' + BRAILLE_BLANK;
  const xHeavy = computeXPreview(boldEmoji);
  // H(2) + i(2) + rocket(2) + braille(2) = 8
  assert.equal(xHeavy.weightedChars, 8);
  assert.equal(xHeavy.doubleWeightCount, 4);

  const thread = computeXPreview('a'.repeat(X_WEIGHTED_LIMIT + 1));
  assert.equal(thread.overLimit, true);
  assert.equal(thread.threadCount, 2);
});

test('accessibility analyzer tracks styled symbols, BMP exceptions, and risk thresholds', () => {
  const clean = analyzeAccessibility('Plain readable post text.');
  assert.equal(clean.risk, 'none');
  assert.equal(clean.styledMathCount, 0);

  const low = analyzeAccessibility(`${transformText('Hook', 'bold-sans').text} followed by plain readable body copy.`);
  assert.equal(low.risk, 'low');
  assert.equal(low.styledMathCount, 4);

  const high = analyzeAccessibility(transformText('Entire post bold', 'script').text + BRAILLE_BLANK);
  assert.equal(high.risk, 'high');
  assert.ok(high.bmpExceptionCount > 0);
  assert.equal(high.brailleSpacerCount, 1);
});

test('max input length throws RangeError cleanly', () => {
  const oversized = 'a'.repeat(MAX_INPUT_LENGTH + 1);
  assert.throws(() => transformText(oversized, 'bold-sans'), RangeError);
  assert.throws(() => stripToPlain(oversized), RangeError);
  assert.throws(() => applyBrailleSpacers(oversized), RangeError);
  assert.throws(() => toggleBulletOnRange(oversized, 0, 10, 'arrow'), RangeError);
});
