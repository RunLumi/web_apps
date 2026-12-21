import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  InspectorError,
  MAX_INPUT_CODE_UNITS,
  PRESETS,
  SHOWCASE_TEXT,
  buildJsonReport,
  encodeCodePointUtf8,
  encodeUtf8Bytes,
  formatEscapes,
  inspectText,
  segmentGraphemes,
  stripHiddenCharacters,
} from '../src/apps/unicode-grapheme-inspector/inspector.ts';

describe('unicode-grapheme-inspector pure logic', () => {
  it('matches worked example numbers for showcase string', () => {
    const res = inspectText(SHOWCASE_TEXT);
    assert.equal(res.stats.graphemes, 17);
    assert.equal(res.stats.codePoints, 24);
    assert.equal(res.stats.utf16Units, 31);
    assert.equal(res.stats.utf8Bytes, 57);
    assert.equal(res.stats.invisibleCount, 1);
    assert.equal(res.stats.zwjSequenceCount, 1);
    assert.equal(res.stats.flagSequenceCount, 1);
    assert.equal(res.riskLevel, 'warning');
    assert.equal(res.stats.lengthMismatch, true);

    const nfc = res.normalization.find((r) => r.form === 'NFC');
    const nfd = res.normalization.find((r) => r.form === 'NFD');
    assert.ok(nfc && nfd);
    assert.equal(nfc.utf8Bytes, 57);
    assert.equal(nfc.codePoints, 24);
    assert.equal(nfd.utf8Bytes, 61);
    assert.equal(nfd.codePoints, 28);
  });

  it('strips hidden ZWSP while preserving ZWJ family emoji intact', () => {
    const cleaned = stripHiddenCharacters(SHOWCASE_TEXT);
    assert.equal(cleaned.removedCount, 1);
    assert.ok(cleaned.cleaned.includes('\u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}'));
    assert.ok(!cleaned.cleaned.includes('\u200B'));

    const re = inspectText(cleaned.cleaned);
    assert.equal(re.stats.graphemes, 16);
    assert.equal(re.stats.codePoints, 23);
    assert.equal(re.stats.utf16Units, 30);
    assert.equal(re.stats.utf8Bytes, 54);
    assert.equal(re.riskLevel, 'clean');
  });

  it('handles pure ASCII with all 4 counts equal', () => {
    const res = inspectText('Hello!');
    assert.equal(res.stats.graphemes, 6);
    assert.equal(res.stats.codePoints, 6);
    assert.equal(res.stats.utf16Units, 6);
    assert.equal(res.stats.utf8Bytes, 6);
    assert.equal(res.stats.lengthMismatch, false);
    assert.equal(res.riskLevel, 'clean');
    assert.equal(res.findings.length, 0);
  });

  it('detects empty input safely', () => {
    const res = inspectText('');
    assert.equal(res.stats.graphemes, 0);
    assert.equal(res.stats.codePoints, 0);
    assert.equal(res.stats.utf16Units, 0);
    assert.equal(res.stats.utf8Bytes, 0);
    assert.equal(res.riskLevel, 'clean');
  });

  it('encodes UTF-8 bytes accurately across 1-, 2-, 3-, and 4-byte ranges', () => {
    assert.deepEqual(encodeCodePointUtf8(0x41), [0x41]); // 'A'
    assert.deepEqual(encodeCodePointUtf8(0x00e9), [0xc3, 0xa9]); // 'é'
    assert.deepEqual(encodeCodePointUtf8(0x1ebf), [0xe1, 0xba, 0xbf]); // 'ế'
    assert.deepEqual(encodeCodePointUtf8(0x1f680), [0xf0, 0x9f, 0x9a, 0x80]); // '🚀'
    assert.deepEqual(encodeCodePointUtf8(0xd800), [0xef, 0xbf, 0xbd]); // lone surrogate -> U+FFFD
    assert.deepEqual(encodeUtf8Bytes('A\u{1F680}'), [0x41, 0xf0, 0x9f, 0x9a, 0x80]);
  });

  it('detects Trojan-Source bidi overrides as critical and strips them', () => {
    const bidiPreset = PRESETS.find((p) => p.id === 'bidi-trojan');
    assert.ok(bidiPreset);
    const res = inspectText(bidiPreset.text);
    assert.equal(res.riskLevel, 'critical');
    assert.equal(res.stats.bidiCount, 3);
    assert.equal(res.stats.invisibleCount, 4);
    assert.ok(res.findings.some((f) => f.kind === 'bidi-override' && f.severity === 'critical'));

    const cleaned = stripHiddenCharacters(bidiPreset.text);
    assert.equal(cleaned.removedCount, 4);
    assert.equal(inspectText(cleaned.cleaned).stats.bidiCount, 0);
  });

  it('detects Cyrillic homoglyph spoofing in mixed-script input and fixes optionally', () => {
    const spoofPreset = PRESETS.find((p) => p.id === 'homoglyph-spoof');
    assert.ok(spoofPreset);
    const res = inspectText(spoofPreset.text, { replaceHomoglyphs: true });
    assert.equal(res.stats.hasMixedScripts, true);
    assert.equal(res.stats.homoglyphCount, 6);
    assert.equal(res.riskLevel, 'warning');
    assert.ok(res.cleanedPreview.replacedHomoglyphsCount === 6);
    assert.ok(res.cleanedPreview.cleaned.includes('paypal.com'));
    assert.ok(res.cleanedPreview.cleaned.includes('admin@runlumi.app'));
  });

  it('strips stray ZWJ outside emoji sequences and normalizes exotic spaces', () => {
    const dirty = 'foo\u200Dbar\u00A0baz\u2003qux';
    const stripped = stripHiddenCharacters(dirty, { normalizeExoticSpaces: true });
    assert.equal(stripped.removedCount, 1);
    assert.equal(stripped.normalizedSpacesCount, 2);
    assert.equal(stripped.cleaned, 'foobar baz qux');
  });

  it('detects unpaired lone surrogates as critical', () => {
    const lone = 'ok\uD83D!';
    const res = inspectText(lone);
    assert.equal(res.stats.loneSurrogateCount, 1);
    assert.equal(res.riskLevel, 'critical');
    assert.ok(res.findings.some((f) => f.kind === 'lone-surrogate'));
    const cleaned = stripHiddenCharacters(lone);
    assert.equal(cleaned.cleaned, 'ok!');
  });

  it('formats JS, Python, CSS, HTML, and JSON escapes accurately for astral emoji', () => {
    const esc = formatEscapes('A\u200B\u{1F680}');
    assert.equal(esc.js, 'A\\u200B\\u{1F680}');
    assert.equal(esc.python, 'A\\u200B\\U0001F680');
    assert.equal(esc.css, 'A\\200B \\1F680 ');
    assert.equal(esc.htmlHex, 'A&#x200B;&#x1F680;');
    assert.equal(esc.htmlDec, 'A&#8203;&#128640;');
    assert.equal(esc.json, '"A\\u200B\\uD83D\\uDE80"');
  });

  it('compares NFC and NFD Vietnamese normalization accurately', () => {
    const vnPreset = PRESETS.find((p) => p.id === 'vn-normalization');
    assert.ok(vnPreset);
    const res = inspectText(vnPreset.text);
    const nfc = res.normalization.find((r) => r.form === 'NFC');
    const nfd = res.normalization.find((r) => r.form === 'NFD');
    assert.ok(nfc && nfd);
    assert.equal(nfc.codePoints, 23);
    assert.equal(nfc.utf8Bytes, 31);
    assert.equal(nfd.codePoints, 31);
    assert.equal(nfd.utf8Bytes, 39);
  });

  it('segments ZWJ emoji and regional flags as single graphemes', () => {
    const emojiPreset = PRESETS.find((p) => p.id === 'emoji-flags');
    assert.ok(emojiPreset);
    const clusters = segmentGraphemes(emojiPreset.text);
    assert.equal(clusters.length, 13);
    const res = inspectText(emojiPreset.text);
    assert.equal(res.stats.zwjSequenceCount, 3);
    assert.equal(res.stats.flagSequenceCount, 2);
  });

  it('throws InspectorError when input exceeds max length', () => {
    const huge = 'a'.repeat(MAX_INPUT_CODE_UNITS + 1);
    assert.throws(
      () => inspectText(huge),
      (err: unknown) => err instanceof InspectorError && err.code === 'input-too-large',
    );
  });

  it('builds valid JSON report', () => {
    const res = inspectText('Hi \u{1F680}');
    const json = buildJsonReport(res);
    const parsed = JSON.parse(json) as {
      summary: { graphemes: number; utf8Bytes: number };
      graphemes: Array<{ segment: string }>;
    };
    assert.equal(parsed.summary.graphemes, 4);
    assert.equal(parsed.summary.utf8Bytes, 7);
    assert.equal(parsed.graphemes.length, 4);
    assert.equal(parsed.graphemes[3].segment, '\u{1F680}');
  });
});
