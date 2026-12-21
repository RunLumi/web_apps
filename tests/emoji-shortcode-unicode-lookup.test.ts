import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildInspectionSummary,
  classifyCodepointRole,
  codePointToUtf16Units,
  codePointToUtf8Bytes,
  DEFAULT_EMOJI_GLYPH,
  EMOJI_CATEGORIES,
  EMOJI_DATABASE,
  findEmojiEntry,
  getEntryCodepointLabels,
  inspectEmoji,
  MAX_INSPECT_INPUT_LENGTH,
  parseInspectInput,
  searchEmojis,
  splitGraphemes,
  stringToCodepoints,
} from '../src/apps/emoji-shortcode-unicode-lookup/emojiData.ts';

test('curated emoji database has 220+ unique glyphs covering all 8 categories', () => {
  assert.ok(
    EMOJI_DATABASE.length >= 220,
    `Expected at least 220 emojis, got ${EMOJI_DATABASE.length}`,
  );

  const seenGlyphs = new Set<string>();
  const seenShortcodes = new Set<string>();
  const categoryCounts = new Map<string, number>();

  for (const entry of EMOJI_DATABASE) {
    assert.ok(entry.glyph.length > 0, `Empty glyph for ${entry.shortcode}`);
    assert.ok(!seenGlyphs.has(entry.glyph), `Duplicate glyph: ${entry.glyph} (${entry.shortcode})`);
    seenGlyphs.add(entry.glyph);

    assert.match(entry.shortcode, /^:[a-z0-9_+-]+:$/, `Invalid shortcode format: ${entry.shortcode}`);
    assert.ok(!seenShortcodes.has(entry.shortcode), `Duplicate shortcode: ${entry.shortcode}`);
    seenShortcodes.add(entry.shortcode);

    assert.ok(entry.name.trim().length > 0, `Missing name for ${entry.shortcode}`);
    assert.ok(entry.keywords.length >= 2, `Expected >=2 keywords for ${entry.shortcode}`);
    assert.ok(EMOJI_CATEGORIES.includes(entry.category), `Unknown category: ${entry.category}`);

    categoryCounts.set(entry.category, (categoryCounts.get(entry.category) ?? 0) + 1);
  }

  for (const cat of EMOJI_CATEGORIES) {
    assert.ok((categoryCounts.get(cat) ?? 0) >= 20, `Category ${cat} has too few entries: ${categoryCounts.get(cat) ?? 0}`);
  }
});

test('worked example: Rocket 🚀 (U+1F680) decomposes identically to spec', () => {
  assert.equal(DEFAULT_EMOJI_GLYPH, '🚀');
  const info = inspectEmoji('🚀');

  assert.equal(info.glyph, '🚀');
  assert.ok(info.matchedEntry !== null);
  assert.equal(info.matchedEntry.shortcode, ':rocket:');
  assert.equal(info.matchedEntry.name, 'Rocket');
  assert.equal(info.codepointCount, 1);
  assert.equal(info.codepointLabels, 'U+1F680');
  assert.equal(info.codepointHexList, '1F680');
  assert.equal(info.utf8Hex, 'F0 9F 9A 80');
  assert.equal(info.byteCount, 4);
  assert.equal(info.utf16Hex, '0xD83D 0xDE80');
  assert.equal(info.utf16UnitCount, 2);
  assert.equal(info.jsEscape, '\\u{1F680}');
  assert.equal(info.jsUtf16Escape, '\\uD83D\\uDE80');
  assert.equal(info.cssEscape, '\\01F680');
  assert.equal(info.htmlHex, '&#x1F680;');
  assert.equal(info.htmlDec, '&#128640;');
  assert.equal(info.pythonEscape, '\\U0001F680');
  assert.equal(info.urlEncoded, '%F0%9F%9A%80');
  assert.equal(info.twemojiId, '1f680');
  assert.equal(info.hasZwj, false);
  assert.equal(info.hasVs16, false);
  assert.equal(info.hasSkinTone, false);
  assert.equal(info.isFlagSequence, false);
  assert.equal(info.isMultiCodepoint, false);

  const summary = buildInspectionSummary(info);
  assert.ok(summary.includes('U+1F680'));
  assert.ok(summary.includes('F0 9F 9A 80'));
  assert.ok(summary.includes('0xD83D 0xDE80'));
});

test('UTF-8 and UTF-16 helpers cross-check against native TextEncoder for BMP and astral codepoints', () => {
  const encoder = new TextEncoder();
  const samples = [0x0041, 0x00e9, 0x20ac, 0x2764, 0xfe0f, 0x1f680, 0x1f3fd, 0x1faf6];

  for (const cp of samples) {
    const ch = String.fromCodePoint(cp);
    const expectedUtf8 = Array.from(encoder.encode(ch));
    assert.deepEqual(codePointToUtf8Bytes(cp), expectedUtf8, `UTF-8 mismatch for U+${cp.toString(16)}`);

    const expectedUtf16: number[] = [];
    for (let i = 0; i < ch.length; i += 1) {
      expectedUtf16.push(ch.charCodeAt(i));
    }
    assert.deepEqual(codePointToUtf16Units(cp), expectedUtf16, `UTF-16 mismatch for U+${cp.toString(16)}`);
  }

  assert.throws(() => codePointToUtf8Bytes(0xd800), RangeError);
  assert.throws(() => codePointToUtf8Bytes(0x110000), RangeError);
  assert.throws(() => codePointToUtf16Units(-1), RangeError);
});

test('complex emoji sequences: ZWJ, skin tone, VS-16, keycap, and regional flag flags', () => {
  // Man Technologist ZWJ sequence
  const dev = inspectEmoji('👨‍💻');
  assert.equal(dev.hasZwj, true);
  assert.equal(dev.isMultiCodepoint, true);
  assert.equal(dev.codepointLabels, 'U+1F468 U+200D U+1F4BB');
  assert.equal(dev.matchedEntry?.shortcode, ':man_technologist:');

  // Skin tone modifier
  const thumb = inspectEmoji('👍🏽');
  assert.equal(thumb.hasSkinTone, true);
  assert.equal(thumb.codepointLabels, 'U+1F44D U+1F3FD');

  // Variation Selector 16 (VS-16)
  const heart = inspectEmoji('❤️');
  assert.equal(heart.hasVs16, true);
  assert.equal(heart.codepointLabels, 'U+2764 U+FE0F');
  assert.equal(heart.pythonEscape, '\\u2764\\uFE0F');
  assert.equal(heart.cssEscape, '\\002764\\00FE0F');

  // Fallback lookup without VS-16 still matches Red Heart
  assert.equal(findEmojiEntry('❤')?.shortcode, ':heart:');

  // Keycap sequence
  const keycap = inspectEmoji('#️⃣');
  assert.equal(keycap.hasKeycap, true);
  assert.equal(keycap.hasVs16, true);
  assert.equal(keycap.codepointLabels, 'U+0023 U+FE0F U+20E3');

  // Flag sequence (Vietnam)
  const vnFlag = inspectEmoji('🇻🇳');
  assert.equal(vnFlag.isFlagSequence, true);
  assert.equal(vnFlag.codepointLabels, 'U+1F1FB U+1F1F3');

  // Role classification sanity
  assert.equal(classifyCodepointRole(0x200d), 'zwj');
  assert.equal(classifyCodepointRole(0xfe0f), 'vs16');
  assert.equal(classifyCodepointRole(0xfe0e), 'vs15');
  assert.equal(classifyCodepointRole(0x1f3fb), 'skin-tone');
  assert.equal(classifyCodepointRole(0x1f1fa), 'regional-indicator');
  assert.equal(classifyCodepointRole(0x20e3), 'keycap');
  assert.equal(classifyCodepointRole(0xe0067), 'tag');
  assert.equal(classifyCodepointRole(0x1f680), 'base');
});

test('arbitrary pasted uncurated emoji still decomposes cleanly', () => {
  // Handshake with light skin tone + rightwards... or a random emoji not in curated DB
  const custom = inspectEmoji('🫶');
  assert.equal(custom.codepointLabels, 'U+1FAF6');
  assert.equal(custom.utf8Hex, 'F0 9F AB B6');
  assert.equal(custom.htmlHex, '&#x1FAF6;');
  assert.equal(custom.htmlDec, '&#129782;');
  assert.equal(custom.matchedEntry, null);

  const clusters = splitGraphemes('🚀👨‍💻🇻🇳');
  assert.equal(clusters.length, 3);
  assert.deepEqual(clusters, ['🚀', '👨‍💻', '🇻🇳']);
});

test('parseInspectInput supports glyphs, U+ hex, 0x hex, escapes, HTML entities, and validates bounds', () => {
  assert.deepEqual(parseInspectInput('🚀'), { glyph: '🚀', source: 'glyph', error: null });
  assert.deepEqual(parseInspectInput('U+1F680'), { glyph: '🚀', source: 'codepoint', error: null });
  assert.deepEqual(parseInspectInput('1F680'), { glyph: '🚀', source: 'codepoint', error: null });
  assert.deepEqual(parseInspectInput('0x2764 0xFE0F'), { glyph: '❤️', source: 'codepoint', error: null });
  assert.deepEqual(parseInspectInput('\\u{1F680}'), { glyph: '🚀', source: 'codepoint', error: null });
  assert.deepEqual(parseInspectInput('&#x1F680;'), { glyph: '🚀', source: 'codepoint', error: null });
  assert.deepEqual(parseInspectInput('&#128640;'), { glyph: '🚀', source: 'codepoint', error: null });

  // Concatenated escapes
  assert.deepEqual(parseInspectInput('\\u{2764}\\u{FE0F}'), { glyph: '❤️', source: 'codepoint', error: null });

  // Error / invalid paths
  assert.deepEqual(parseInspectInput('   '), { glyph: '', source: 'empty', error: 'errEmpty' });
  assert.deepEqual(parseInspectInput('U+110000'), { glyph: '', source: 'invalid', error: 'errInvalidCodepoint' });
  assert.deepEqual(parseInspectInput('U+D800'), { glyph: '', source: 'invalid', error: 'errInvalidCodepoint' });
  assert.deepEqual(parseInspectInput('U+ZZZZ'), { glyph: '', source: 'invalid', error: 'errInvalidCodepoint' });
  assert.deepEqual(parseInspectInput('🚀'.repeat(MAX_INSPECT_INPUT_LENGTH)), {
    glyph: '',
    source: 'invalid',
    error: 'errTooLong',
  });
});

test('searchEmojis matches name, shortcode, keyword, glyph, hex codepoint, and category filter', () => {
  // By hex codepoint
  const byHex = searchEmojis('1F680');
  assert.equal(byHex[0]?.shortcode, ':rocket:');

  const byUPlus = searchEmojis('u+1f680');
  assert.equal(byUPlus[0]?.shortcode, ':rocket:');

  // By shortcode with/without colons
  const byShortcode = searchEmojis(':rocket:');
  assert.equal(byShortcode[0]?.glyph, '🚀');

  // By keyword
  const byKeyword = searchEmojis('deploy');
  assert.ok(byKeyword.some((e) => e.shortcode === ':rocket:'));

  // By exact glyph
  const byGlyph = searchEmojis('🐛');
  assert.equal(byGlyph[0]?.shortcode, ':bug:');

  // Category filter narrows results strictly
  const devOnly = searchEmojis('', 'Dev & UI');
  assert.ok(devOnly.length >= 30);
  assert.ok(devOnly.every((e) => e.category === 'Dev & UI'));

  // Non-matching query returns empty list
  assert.deepEqual(searchEmojis('nonexistent_xyz_token_999'), []);

  // Codepoint label helper
  const rocket = findEmojiEntry('🚀');
  assert.ok(rocket !== null);
  assert.equal(getEntryCodepointLabels(rocket), 'U+1F680');

  // stringToCodepoints strips nothing valid
  assert.deepEqual(stringToCodepoints('A🚀'), [0x41, 0x1f680]);
});
