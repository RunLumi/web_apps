import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanText,
  countLines,
  DEFAULT_OPTIONS,
  DEFAULT_SAMPLE_TEXT,
  detectActivePreset,
  inspectInvisibleChars,
  MAX_INPUT_CHARS,
  PRESETS,
  renderWhitespaceGlyphs,
  sumZeroWidthAndNbsp,
  tokenizeWhitespaceGlyphs,
  utf8ByteLength,
  validateInput,
} from '../src/apps/whitespace-line-cleaner/cleaner.ts';

test('worked example produces exact output and verified KPIs', () => {
  const input = '\uFEFF  Quarterly\u00A0\u00A0Report   \r\nfor\u200B Q4   2026\t \r\n\r\n\r\nTotal:\t\t$42,000   ';
  const result = cleanText(input, PRESETS.pdf);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.output, 'Quarterly Report for Q4 2026\n\nTotal: $42,000');
  assert.equal(result.stats.invisibleRemoved, 2); // BOM + ZWSP
  assert.equal(result.stats.unicodeSpacesReplaced, 2); // 2 NBSP
  assert.equal(result.stats.lineEndingsNormalized, 4); // 4 CRLF -> LF
  assert.equal(result.stats.tabsConverted, 3); // 3 tabs -> 12 spaces
  assert.equal(result.stats.blankLinesRemoved, 1); // 2 blank lines -> 1 blank line
  assert.equal(result.stats.linesUnwrapped, 1); // line 1 + line 2 joined
  assert.equal(result.stats.inputChars, 65);
  assert.equal(result.stats.outputChars, 44);
  assert.equal(result.stats.charsRemoved, 21);
  assert.equal(result.stats.inputLines, 5);
  assert.equal(result.stats.outputLines, 3);
  assert.equal(result.stats.lineDelta, -2);
  assert.equal(sumZeroWidthAndNbsp(result.stats.outputInvisible), 0);
  // UTF-8 byte saving: BOM is 3 bytes (+2), ZWSP is 3 bytes (+2), NBSP is 2 bytes each (+2 total)
  assert.equal(result.stats.inputBytes, 71);
  assert.equal(result.stats.outputBytes, 44);
  assert.equal(result.stats.bytesSaved, 27);
});

test('strip invisible removes BOM, ZWSP, ZWNJ, ZWJ, word joiner, and soft hyphen', () => {
  const input = '\uFEFFa\u200Bb\u200Cc\u200Dd\u2060e\u00ADf';
  const result = cleanText(input, {
    ...PRESETS.trailing,
    stripInvisible: true,
    trimTrailing: false,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.output, 'abcdef');
  assert.equal(result.stats.invisibleRemoved, 6);
  assert.equal(result.stats.inputInvisible.bom, 1);
  assert.equal(result.stats.inputInvisible.zwsp, 1);
  assert.equal(result.stats.inputInvisible.zwnj, 1);
  assert.equal(result.stats.inputInvisible.zwj, 1);
  assert.equal(result.stats.inputInvisible.wordJoiner, 1);
  assert.equal(result.stats.inputInvisible.softHyphen, 1);
  assert.equal(result.stats.outputInvisible.bom, 0);
  assert.equal(result.stats.outputInvisible.zwsp, 0);
});

test('normalize Unicode spaces converts NBSP, ideographic, thin, en, and em spaces', () => {
  const input = 'a\u00A0b\u3000c\u2009d\u2002e\u2003f\u202Fg';
  const result = cleanText(input, {
    ...PRESETS.trailing,
    normalizeUnicodeSpaces: true,
    trimTrailing: false,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.output, 'a b c d e f g');
  assert.equal(result.stats.unicodeSpacesReplaced, 6);
  assert.equal(result.stats.inputInvisible.nbsp, 1);
  assert.equal(result.stats.inputInvisible.ideographicSpace, 1);
  assert.equal(result.stats.inputInvisible.otherUnicodeSpace, 4);
});

test('strip ASCII control characters keeps tab, CR, and LF', () => {
  const input = 'a\u0000b\u0007c\u000Bd\u000Ce\u001Ff\u007Fg\th\r\ni';
  const result = cleanText(input, {
    ...PRESETS.trailing,
    stripControlChars: true,
    trimTrailing: false,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.output, 'abcdefg\th\r\ni');
  assert.equal(result.stats.controlCharsRemoved, 6);
});

test('line ending normalization supports LF, CRLF, and keep', () => {
  const mixed = 'a\r\nb\rc\nd';
  const toLf = cleanText(mixed, {
    ...PRESETS.trailing,
    trimTrailing: false,
    lineEndingMode: 'lf',
  });
  assert.equal(toLf.ok && toLf.output, 'a\nb\nc\nd');
  assert.equal(toLf.ok && toLf.stats.lineEndingsNormalized, 2);

  const toCrlf = cleanText(mixed, {
    ...PRESETS.trailing,
    trimTrailing: false,
    lineEndingMode: 'crlf',
  });
  assert.equal(toCrlf.ok && toCrlf.output, 'a\r\nb\r\nc\r\nd');
  assert.equal(toCrlf.ok && toCrlf.stats.lineEndingsNormalized, 2);

  const kept = cleanText(mixed, {
    ...PRESETS.trailing,
    trimTrailing: false,
    lineEndingMode: 'keep',
  });
  assert.equal(kept.ok && kept.output, mixed);
  assert.equal(kept.ok && kept.stats.lineEndingsNormalized, 0);
});

test('tabs <-> spaces conversion respects width 2, 4, and 8', () => {
  const withTab = 'a\tb\tc';
  const to2 = cleanText(withTab, {
    ...PRESETS.trailing,
    trimTrailing: false,
    tabMode: 'tabsToSpaces',
    tabWidth: 2,
  });
  assert.equal(to2.ok && to2.output, 'a  b  c');
  assert.equal(to2.ok && to2.stats.tabsConverted, 2);

  const to8 = cleanText(withTab, {
    ...PRESETS.trailing,
    trimTrailing: false,
    tabMode: 'tabsToSpaces',
    tabWidth: 8,
  });
  assert.equal(to8.ok && to8.output, 'a        b        c');
  assert.equal(to8.ok && to8.stats.tabsConverted, 2);

  const toTabs = cleanText('    hello        world', {
    ...PRESETS.trailing,
    trimTrailing: false,
    tabMode: 'spacesToTabs',
    tabWidth: 4,
  });
  assert.equal(toTabs.ok && toTabs.output, '\thello\t\tworld');
  assert.equal(toTabs.ok && toTabs.stats.tabsConverted, 3);
});

test('collapseSpaces preserves leading indentation when preserveIndent is enabled', () => {
  const input = '    indented    line   here\n  two   spaces';
  const preserved = cleanText(input, {
    ...PRESETS.trailing,
    trimTrailing: false,
    collapseSpaces: true,
    preserveIndent: true,
  });
  assert.equal(preserved.ok && preserved.output, '    indented line here\n  two spaces');
  assert.equal(preserved.ok && preserved.stats.spacesCollapsed, 7);

  const notPreserved = cleanText(input, {
    ...PRESETS.trailing,
    trimTrailing: false,
    collapseSpaces: true,
    preserveIndent: false,
  });
  assert.equal(notPreserved.ok && notPreserved.output, ' indented line here\n two spaces');
  assert.equal(notPreserved.ok && notPreserved.stats.spacesCollapsed, 11);
});

test('preset: Trim Trailing Only leaves tabs, NBSP, CRLF, leading spaces, and blank lines intact', () => {
  const input = '  hello\u00A0\u00A0world   \r\n\r\n\r\n\tindented  \t';
  const result = cleanText(input, PRESETS.trailing);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.output, '  hello\u00A0\u00A0world\r\n\r\n\r\n\tindented');
  assert.equal(result.stats.trailingSpacesRemoved, 6);
  assert.equal(result.stats.unicodeSpacesReplaced, 0);
  assert.equal(result.stats.lineEndingsNormalized, 0);
  assert.equal(result.stats.blankLinesRemoved, 0);
});

test('preset: Single-Line Flatten collapses multi-paragraph messy text to one line', () => {
  const input = '  Line one   here\r\nLine two\r\n\r\n\r\nParagraph   two\u00A0end  ';
  const result = cleanText(input, PRESETS.flatten);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.output, 'Line one here Line two Paragraph two end');
  assert.equal(result.stats.outputLines, 1);
  assert.equal(result.stats.blankLinesRemoved, 2);
  assert.equal(result.stats.linesUnwrapped, 2);
});

test('preset: Markdown-Safe Cleanup preserves code indentation and double spaces inside lines, ensures trailing LF', () => {
  const input = '  # Heading   \r\n\r\n\r\n  - item   one\r\n    - nested  \r\n\r\n    const a =  1;  ';
  const result = cleanText(input, PRESETS.markdown);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.output, '# Heading\n\n  - item   one\n    - nested\n\n    const a =  1;\n');
  assert.equal(result.output.endsWith('\n'), true);
  assert.equal(result.output.endsWith('\n\n'), false);
});

test('preset: Deep Invisible Purge keeps paragraph line structure while removing all hidden noise', () => {
  const input = '\uFEFF  Alpha\u200B   beta   \n\n\n   \n  Gamma\u00A0\u3000delta\u0007  ';
  const result = cleanText(input, PRESETS.purge);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.output, 'Alpha beta\n\nGamma delta');
  assert.equal(result.stats.invisibleRemoved, 2);
  assert.equal(result.stats.unicodeSpacesReplaced, 2);
  assert.equal(result.stats.controlCharsRemoved, 1);
  assert.equal(result.stats.blankLinesRemoved, 2);
});

test('blankLineMode keep vs collapse vs remove', () => {
  const input = 'a\n\n\nb\n   \n\nc';
  const keep = cleanText(input, {
    ...PRESETS.trailing,
    trimTrailing: true,
    blankLineMode: 'keep',
  });
  assert.equal(keep.ok && keep.output, 'a\n\n\nb\n\n\nc');

  const collapse = cleanText(input, {
    ...PRESETS.trailing,
    trimTrailing: true,
    blankLineMode: 'collapse',
  });
  assert.equal(collapse.ok && collapse.output, 'a\n\nb\n\nc');
  assert.equal(collapse.ok && collapse.stats.blankLinesRemoved, 2);

  const remove = cleanText(input, {
    ...PRESETS.trailing,
    trimTrailing: true,
    blankLineMode: 'remove',
  });
  assert.equal(remove.ok && remove.output, 'a\nb\nc');
  assert.equal(remove.ok && remove.stats.blankLinesRemoved, 4);
});

test('ensureTrailingNewline collapses multiple trailing newlines to exactly one', () => {
  const input = 'hello\n\n\n';
  const result = cleanText(input, {
    ...PRESETS.trailing,
    trimTrailing: false,
    ensureTrailingNewline: true,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.output, 'hello\n');
});

test('ensureTrailingNewline keeps empty input empty', () => {
  const result = cleanText('', { ...PRESETS.markdown });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.output, '');
  assert.equal(result.stats.inputChars, 0);
  assert.equal(result.stats.outputChars, 0);
  assert.equal(result.stats.inputLines, 0);
  assert.equal(result.stats.outputLines, 0);
  assert.equal(result.stats.reductionFraction, 0);
});

test('whitespace-only input with trimOuter becomes empty cleanly', () => {
  const input = '\uFEFF  \t  \r\n   \u00A0\u200B  ';
  const result = cleanText(input, PRESETS.purge);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.output, '');
  assert.equal(result.stats.outputLines, 0);
  assert.equal(result.stats.reductionFraction, 1);
});

test('input exceeding MAX_INPUT_CHARS returns structured error', () => {
  const tooLong = 'a'.repeat(MAX_INPUT_CHARS + 1);
  assert.deepEqual(validateInput(tooLong), {
    code: 'tooLong',
    length: MAX_INPUT_CHARS + 1,
    max: MAX_INPUT_CHARS,
  });
  const result = cleanText(tooLong, DEFAULT_OPTIONS);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.error.code, 'tooLong');
});

test('whitespace glyph visualizer renders exact requested symbols', () => {
  const sample = '\uFEFFA B\u00A0C\tD\r\nE\u200BF\rG\nH\u0007';
  const rendered = renderWhitespaceGlyphs(sample);
  assert.equal(rendered, '⊘A·B⍽C→D␍↵\nE⊘F␍\nG↵\nH␦');

  const tokens = tokenizeWhitespaceGlyphs('a \u00A0\t\u200B\n');
  assert.deepEqual(
    tokens.map((t) => [t.kind, t.value]),
    [
      ['text', 'a'],
      ['space', '·'],
      ['nbsp', '⍽'],
      ['tab', '→'],
      ['zw', '⊘'],
      ['lf', '↵'],
    ],
  );
});

test('DEFAULT_SAMPLE_TEXT cleans thoroughly and detectActivePreset identifies custom vs preset', () => {
  const result = cleanText(DEFAULT_SAMPLE_TEXT, DEFAULT_OPTIONS);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.ok(result.stats.charsRemoved > 0);
  assert.ok(result.stats.bytesSaved > 0);
  assert.ok(result.stats.invisibleRemoved > 0);
  assert.ok(result.stats.unicodeSpacesReplaced > 0);
  assert.ok(result.stats.controlCharsRemoved > 0);
  assert.ok(result.stats.tabsConverted > 0);
  assert.ok(result.stats.blankLinesRemoved > 0);
  assert.ok(result.stats.trailingSpacesRemoved > 0);
  assert.equal(sumZeroWidthAndNbsp(result.stats.outputInvisible), 0);

  assert.equal(detectActivePreset(PRESETS.pdf), 'pdf');
  assert.equal(detectActivePreset(PRESETS.markdown), 'markdown');
  assert.equal(detectActivePreset({ ...PRESETS.pdf, tabWidth: 8 }), null);
});

test('utf8ByteLength handles ASCII, Latin, Vietnamese, and emoji surrogate pairs', () => {
  assert.equal(utf8ByteLength('abc'), 3);
  assert.equal(utf8ByteLength('\u00A0'), 2);
  assert.equal(utf8ByteLength('\u200B'), 3);
  assert.equal(utf8ByteLength('\uFEFF'), 3);
  assert.equal(utf8ByteLength('Tiếng Việt'), 14);
  assert.equal(utf8ByteLength('😀'), 4);
  assert.equal(countLines('a\r\nb\nc\rd'), 4);
  assert.equal(inspectInvisibleChars('a\nb').lf, 1);
});
