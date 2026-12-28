import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeInvisibleChars,
  DEFAULT_SAMPLE,
  MAX_INPUT_BYTES,
  utf8ByteLength,
} from '../src/apps/invisible-char-remover/invisible.ts';

test('default sample matches exact worked example numbers and revealed output', () => {
  const res = analyzeInvisibleChars(DEFAULT_SAMPLE);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.totalDetected, 5);
  assert.equal(res.data.totalRemoved, 4);
  assert.equal(res.data.totalReplaced, 1);
  assert.equal(res.data.totalChanged, 5);
  assert.equal(res.data.totalKept, 0);
  assert.equal(res.data.bytesBefore, 25);
  assert.equal(res.data.bytesAfter, 13);
  assert.equal(res.data.bytesSaved, 12);
  assert.equal(res.data.hasBidiWarning, true);
  assert.equal(res.data.hasTrojanSourceWarning, false);
  assert.equal(res.data.bidiCount, 1);
  assert.equal(res.data.trojanSourceCount, 0);

  assert.equal(res.data.cleaned, 'Hello  World!');
  assert.equal(
    res.data.revealed,
    '[BOM U+FEFF]Hello[ZWSP U+200B] [NBSP U+00A0]World[SHY U+00AD]![LRM U+200E]',
  );

  const hexes = res.data.summary.map((row) => row.hex).sort();
  assert.deepEqual(hexes, ['U+00A0', 'U+00AD', 'U+200B', 'U+200E', 'U+FEFF']);
});

test('removes BOM, ZWSP, ZWNJ, and WJ when removeZeroWidth is enabled and keeps when disabled', () => {
  const input = '\uFEFFa\u200Bb\u200Cc\u2060d';
  const stripped = analyzeInvisibleChars(input);
  if (!stripped.ok) assert.fail(stripped.error);
  assert.equal(stripped.data.cleaned, 'abcd');
  assert.equal(stripped.data.totalDetected, 4);
  assert.equal(stripped.data.totalRemoved, 4);
  assert.equal(
    stripped.data.revealed,
    '[BOM U+FEFF]a[ZWSP U+200B]b[ZWNJ U+200C]c[WJ U+2060]d',
  );

  const kept = analyzeInvisibleChars(input, { removeZeroWidth: false });
  if (!kept.ok) assert.fail(kept.error);
  assert.equal(kept.data.cleaned, input);
  assert.equal(kept.data.totalDetected, 4);
  assert.equal(kept.data.totalRemoved, 0);
  assert.equal(kept.data.totalKept, 4);
  assert.ok(kept.data.summary.every((row) => row.action === 'kept'));
});

test('ZWJ handles both emoji-preserved mode and strict removal mode', () => {
  const technologist = '👩\u200D💻';
  const preserved = analyzeInvisibleChars(technologist, {
    removeZeroWidth: true,
    preserveEmojiZwj: true,
  });
  if (!preserved.ok) assert.fail(preserved.error);
  assert.equal(preserved.data.cleaned, technologist);
  assert.equal(preserved.data.totalDetected, 1);
  assert.equal(preserved.data.totalKept, 1);
  assert.equal(preserved.data.totalRemoved, 0);
  assert.equal(preserved.data.summary[0].action, 'kept');

  const removed = analyzeInvisibleChars(technologist, {
    removeZeroWidth: true,
    preserveEmojiZwj: false,
  });
  if (!removed.ok) assert.fail(removed.error);
  assert.equal(removed.data.cleaned, '👩💻');
  assert.equal(removed.data.totalRemoved, 1);
  assert.equal(removed.data.totalKept, 0);
  assert.equal(removed.data.summary[0].action, 'removed');
});

test('preserves multi-ZWJ heart & skin-tone emoji sequences while stripping stray ASCII ZWJ', () => {
  const mixed = '👩\u200D❤️\u200D👨 hi\u200Dthere';
  const res = analyzeInvisibleChars(mixed, {
    removeZeroWidth: true,
    preserveEmojiZwj: true,
    removeSoftHyphens: true,
  });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.cleaned, '👩\u200D❤️\u200D👨 hithere');
  const zwjRow = res.data.summary.find((r) => r.codePoint === 0x200d);
  assert.ok(zwjRow);
  assert.equal(zwjRow.count, 3);
  assert.equal(zwjRow.keptCount, 2);
  assert.equal(zwjRow.removedCount, 1);
  assert.equal(zwjRow.action, 'mixed');

  const vs16Row = res.data.summary.find((r) => r.codePoint === 0xfe0f);
  assert.ok(vs16Row);
  assert.equal(vs16Row.action, 'kept');
});

test('normalizes NBSP and other non-standard Unicode spaces to ASCII spaces', () => {
  const input = 'a\u00A0b\u2000c\u2002d\u2003e\u2009f\u200Ag\u202Fh\u205Fi\u3000j';
  const res = analyzeInvisibleChars(input);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.cleaned, 'a b c d e f g h i j');
  assert.equal(res.data.totalDetected, 9);
  assert.equal(res.data.totalReplaced, 9);
  assert.equal(res.data.totalRemoved, 0);
  assert.ok(res.data.summary.every((row) => row.action === 'replaced'));
  assert.ok(res.data.revealed.includes('[NBSP U+00A0]'));
  assert.ok(res.data.revealed.includes('[IDEO-SP U+3000]'));

  const kept = analyzeInvisibleChars(input, { replaceSpecialSpaces: false });
  if (!kept.ok) assert.fail(kept.error);
  assert.equal(kept.data.cleaned, input);
  assert.equal(kept.data.totalKept, 9);
});

test('detects and removes soft hyphens, invisible fillers, and non-emoji variation selectors', () => {
  const input = 'soft\u00ADhy\u034Fphen\u180E\u2800\u3164A\uFE00\uFE0F';
  const res = analyzeInvisibleChars(input);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.cleaned, 'softhyphenA');
  assert.equal(res.data.totalDetected, 7);
  assert.equal(res.data.totalRemoved, 7);
  assert.ok(res.data.revealed.includes('[SHY U+00AD]'));
  assert.ok(res.data.revealed.includes('[CGJ U+034F]'));
  assert.ok(res.data.revealed.includes('[MVS U+180E]'));
  assert.ok(res.data.revealed.includes('[BRAILLE-BLANK U+2800]'));
  assert.ok(res.data.revealed.includes('[HANGUL-FILLER U+3164]'));
  assert.ok(res.data.revealed.includes('[VS1 U+FE00]'));
  assert.ok(res.data.revealed.includes('[VS16 U+FE0F]'));
});

test('detects Trojan Source bidi overrides and isolates with strong warning flags', () => {
  const input = 'const access = "\u202E\u2066admin\u2069\u202C";';
  const res = analyzeInvisibleChars(input);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.hasBidiWarning, true);
  assert.equal(res.data.hasTrojanSourceWarning, true);
  assert.equal(res.data.bidiCount, 4);
  assert.equal(res.data.trojanSourceCount, 4);
  assert.equal(res.data.cleaned, 'const access = "admin";');
  assert.ok(res.data.revealed.includes('[RLO U+202E]'));
  assert.ok(res.data.revealed.includes('[LRI U+2066]'));
  assert.ok(res.data.revealed.includes('[PDI U+2069]'));
  assert.ok(res.data.revealed.includes('[PDF U+202C]'));

  const kept = analyzeInvisibleChars(input, { removeBidiControls: false });
  if (!kept.ok) assert.fail(kept.error);
  assert.equal(kept.data.hasTrojanSourceWarning, true);
  assert.equal(kept.data.cleaned, input);
  assert.equal(kept.data.totalKept, 4);
});

test('handles ASCII control characters, preserving newlines and optionally replacing tabs', () => {
  const input = 'line1\u0000\u0007\u001B\u007F\tcol\r\nline2';
  const defaultRes = analyzeInvisibleChars(input);
  if (!defaultRes.ok) assert.fail(defaultRes.error);
  assert.equal(defaultRes.data.cleaned, 'line1\tcol\r\nline2');
  assert.equal(defaultRes.data.totalDetected, 4);
  assert.equal(defaultRes.data.totalRemoved, 4);
  assert.ok(defaultRes.data.revealed.includes('[NUL U+0000]'));
  assert.ok(defaultRes.data.revealed.includes('[BEL U+0007]'));
  assert.ok(defaultRes.data.revealed.includes('[ESC U+001B]'));
  assert.ok(defaultRes.data.revealed.includes('[DEL U+007F]'));

  const tabRes = analyzeInvisibleChars(input, { replaceTabsWithSpaces: true });
  if (!tabRes.ok) assert.fail(tabRes.error);
  assert.equal(tabRes.data.cleaned, 'line1 col\r\nline2');
  assert.equal(tabRes.data.totalDetected, 5);
  assert.equal(tabRes.data.totalRemoved, 4);
  assert.equal(tabRes.data.totalReplaced, 1);
  assert.ok(tabRes.data.revealed.includes('[TAB U+0009]'));
});

test('preserves normal Vietnamese UTF-8 text and computes accurate byte savings', () => {
  const cleanVi = 'Xin chào Việt Nam!';
  const dirtyVi = `\uFEFFXin\u200B chào\u00A0Việt Nam!`;
  const res = analyzeInvisibleChars(dirtyVi);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.cleaned, cleanVi);
  assert.equal(res.data.bytesBefore, utf8ByteLength(dirtyVi));
  assert.equal(res.data.bytesAfter, utf8ByteLength(cleanVi));
  // BOM (3) + ZWSP (3) + NBSP (2 -> 1 = save 1) = 7 bytes saved
  assert.equal(res.data.bytesSaved, 7);
});

test('handles empty input and clean ASCII text', () => {
  const empty = analyzeInvisibleChars('');
  if (!empty.ok) assert.fail(empty.error);
  assert.equal(empty.data.cleaned, '');
  assert.equal(empty.data.revealed, '');
  assert.equal(empty.data.totalDetected, 0);
  assert.equal(empty.data.bytesBefore, 0);
  assert.equal(empty.data.bytesAfter, 0);
  assert.equal(empty.data.bytesSaved, 0);
  assert.equal(empty.data.summary.length, 0);

  const plain = analyzeInvisibleChars('Plain text 123.\nSecond line.');
  if (!plain.ok) assert.fail(plain.error);
  assert.equal(plain.data.cleaned, 'Plain text 123.\nSecond line.');
  assert.equal(plain.data.totalDetected, 0);
  assert.equal(plain.data.hasBidiWarning, false);
});

test('enforces the 500 KB UTF-8 input byte limit', () => {
  const exact = 'a'.repeat(MAX_INPUT_BYTES);
  const okRes = analyzeInvisibleChars(exact);
  assert.equal(okRes.ok, true);

  const tooBigAscii = 'a'.repeat(MAX_INPUT_BYTES + 1);
  const errAscii = analyzeInvisibleChars(tooBigAscii);
  assert.equal(errAscii.ok, false);
  if (!errAscii.ok) {
    assert.equal(errAscii.error, 'input_too_large');
    assert.equal(errAscii.bytes, MAX_INPUT_BYTES + 1);
    assert.equal(errAscii.maxBytes, MAX_INPUT_BYTES);
  }

  // Multibyte characters trigger byte guard before character length exceeds 500,000
  const tooBigUtf8 = '\u200B'.repeat(Math.floor(MAX_INPUT_BYTES / 3) + 1);
  const errUtf8 = analyzeInvisibleChars(tooBigUtf8);
  assert.equal(errUtf8.ok, false);
});

test('keeps emoji variation selectors in keycap and text-presentation sequences', () => {
  // Keycap emoji (digit or # plus U+FE0F U+20E3) and a text-style check mark (U+FE0E).
  const input = '1\uFE0F\u20E3 #\uFE0F\u20E3 \u2714\uFE0E';
  const res = analyzeInvisibleChars(input);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.cleaned, input);
  assert.equal(res.data.totalKept, 3);
  assert.equal(res.data.totalRemoved, 0);

  // A selector on a plain digit with no keycap mark is still stray.
  const stray = analyzeInvisibleChars('1\uFE0F2');
  if (!stray.ok) assert.fail(stray.error);
  assert.equal(stray.data.cleaned, '12');
});

test('treats the Arabic Letter Mark U+061C as a bidi control', () => {
  const res = analyzeInvisibleChars('a\u061Cb');
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.cleaned, 'ab');
  assert.equal(res.data.bidiCount, 1);
  assert.equal(res.data.hasBidiWarning, true);
  assert.equal(res.data.hasTrojanSourceWarning, false);
  assert.ok(res.data.revealed.includes('[ALM U+061C]'));
});

test('removes invisible operators, deprecated format controls and annotation marks', () => {
  const hidden = [
    0x115f, 0x1160, 0x2061, 0x2062, 0x2063, 0x2064, 0x206a, 0x206f, 0xffa0, 0xfff9, 0xfffb,
  ];
  const input = `a${String.fromCodePoint(...hidden)}b`;
  const res = analyzeInvisibleChars(input);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.cleaned, 'ab');
  assert.equal(res.data.totalRemoved, hidden.length);
  assert.ok(res.data.revealed.includes('[INV-SEP U+2063]'));

  // Boundary: U+2065 is unassigned and stays; the option turned off keeps everything.
  const unassigned = analyzeInvisibleChars('a\u2065b');
  if (!unassigned.ok) assert.fail(unassigned.error);
  assert.equal(unassigned.data.totalDetected, 0);
  const off = analyzeInvisibleChars(input, { removeSoftHyphens: false });
  if (!off.ok) assert.fail(off.error);
  assert.equal(off.data.cleaned, input);
  assert.equal(off.data.totalKept, hidden.length);
});

test('removes hidden tag characters but keeps the three emoji subdivision flags', () => {
  const tags = (text: string) =>
    String.fromCodePoint(...Array.from(text, (c) => 0xe0000 + c.charCodeAt(0)));
  const cancel = '\u{E007F}';
  const flags = ['gbeng', 'gbsct', 'gbwls'].map((r) => `\u{1F3F4}${tags(r)}${cancel}`).join(' ');

  const kept = analyzeInvisibleChars(flags);
  if (!kept.ok) assert.fail(kept.error);
  assert.equal(kept.data.cleaned, flags);
  assert.equal(kept.data.totalKept, 18);

  const strict = analyzeInvisibleChars(flags, { preserveEmojiZwj: false });
  if (!strict.ok) assert.fail(strict.error);
  assert.equal(strict.data.cleaned, '\u{1F3F4} \u{1F3F4} \u{1F3F4}');

  // Smuggled text, with or without a black flag in front, and an unterminated flag.
  for (const [input, cleaned] of [
    [`Hi${tags('do it')}`, 'Hi'],
    [`\u{1F3F4}${tags('secret')}${cancel}`, '\u{1F3F4}'],
    [`\u{1F3F4}${tags('gbeng')}`, '\u{1F3F4}'],
    [`\u{1F3F4}${tags('gbeng')}${cancel}${tags('x')}`, `\u{1F3F4}${tags('gbeng')}${cancel}`],
  ]) {
    const res = analyzeInvisibleChars(input);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.cleaned, cleaned);
  }
});

test('per-character counts add up to the totals on mixed input', () => {
  const res = analyzeInvisibleChars('\uFEFF\u200B\u200B\u00A0\u2063\u{E0061}👩\u200D💻\u0007');
  if (!res.ok) assert.fail(res.error);
  const sum = (key: 'count' | 'removedCount' | 'replacedCount' | 'keptCount') =>
    res.data.summary.reduce((total, row) => total + row[key], 0);
  assert.equal(res.data.totalDetected, 8);
  assert.equal(sum('count'), res.data.totalDetected);
  assert.equal(sum('removedCount'), res.data.totalRemoved);
  assert.equal(sum('replacedCount'), res.data.totalReplaced);
  assert.equal(sum('keptCount'), res.data.totalKept);
});

test('scans a maximum-size run of tag characters without stalling', () => {
  const input = '\u{E0061}'.repeat(MAX_INPUT_BYTES / 4);
  const started = performance.now();
  const res = analyzeInvisibleChars(input);
  const elapsed = performance.now() - started;
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.totalRemoved, MAX_INPUT_BYTES / 4);
  // A quadratic look-back took over 10 s here; a linear scan takes well under 1 s.
  assert.ok(elapsed < 5000, `${Math.round(elapsed)} ms`);
});

test('keeps the joiners that Persian and Indic words need', () => {
  // Persian ZWNJ, Devanagari half form, Sinhala conjunct, Malayalam word-final chillu.
  const input = 'می\u200Cروم क्\u200Dष ශ්\u200Dරී ന്\u200D.';
  const res = analyzeInvisibleChars(input);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.cleaned, input);
  assert.equal(res.data.totalKept, 4);

  const strict = analyzeInvisibleChars(input, { preserveEmojiZwj: false });
  if (!strict.ok) assert.fail(strict.error);
  assert.equal(strict.data.totalRemoved, 4);
});

test('strips joiners that have no script word around them', () => {
  // Latin text, text edges, one Persian side only, and a doubled joiner.
  for (const [input, cleaned] of [
    ['pass\u200Cword\u200D', 'password'],
    ['\u200Cمی\u200C', 'می'],
    ['می\u200C abc', 'می abc'],
    ['a\u200Cی', 'aی'],
    ['می\u200C\u200Cروم', 'میروم'],
    ['۱\u200C۲', '۱۲'],
  ]) {
    const res = analyzeInvisibleChars(input);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.cleaned, cleaned);
  }
});
