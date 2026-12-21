import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_INPUT_BYTES,
  MAX_LINES,
  MAX_PREVIEW_ROWS,
  MAX_REGEX_LENGTH,
  PRESETS,
  LineProcessError,
  applyQuoteMode,
  countUtf8Bytes,
  decodeJoinerEscapes,
  detectLineEnding,
  processBulkLines,
  renderTokens,
  toSlug,
} from '../src/apps/bulk-line-prefix-suffix/lines.ts';

function getPresetOptions(id: string) {
  const preset = PRESETS.find((p) => p.id === id);
  assert.ok(preset, `Preset ${id} must exist`);
  return preset.options;
}

describe('bulk-line-prefix-suffix', () => {
  it('matches the worked example in locales exactly', () => {
    const input = "alice\nO'Reilly\nbob\nalice";
    const result = processBulkLines(input, {
      ...getPresetOptions('sql-in'),
      dedupe: true,
    });

    assert.equal(result.lineEnding, 'lf');
    assert.equal(result.inputLines, 4);
    assert.equal(result.outputLines, 3);
    assert.equal(result.removedDuplicates, 1);
    assert.equal(result.removedBlank, 0);
    assert.equal(result.inputBytes, 24);
    assert.equal(result.outputBytes, 41);
    assert.equal(result.byteDelta, 17);
    assert.equal(Math.round(result.byteDeltaRatio * 100), 71);
    assert.equal(result.output, "IN (\n  'alice',\n  'O''Reilly',\n  'bob'\n);");
    assert.deepEqual(result.previewRows, [
      { index: 1, before: 'alice', after: "  'alice'," },
      { index: 2, before: "O'Reilly", after: "  'O''Reilly'," },
      { index: 3, before: 'bob', after: "  'bob'" },
    ]);
  });

  it('returns empty zeroed stats for empty input even with outer wrapper', () => {
    const result = processBulkLines('', getPresetOptions('sql-in'));
    assert.equal(result.output, '');
    assert.equal(result.inputLines, 0);
    assert.equal(result.outputLines, 0);
    assert.equal(result.inputBytes, 0);
    assert.equal(result.outputBytes, 0);
    assert.equal(result.byteDelta, 0);
    assert.equal(result.byteDeltaRatio, 0);
    assert.equal(result.lineEnding, 'none');
    assert.equal(result.previewRows.length, 0);
  });

  it('detects line endings accurately and preserves CRLF/CR when enabled', () => {
    assert.equal(detectLineEnding('single line'), 'none');
    assert.equal(detectLineEnding('a\nb\nc'), 'lf');
    assert.equal(detectLineEnding('a\r\nb\r\nc'), 'crlf');
    assert.equal(detectLineEnding('a\rb\rc'), 'cr');
    assert.equal(detectLineEnding('a\r\nb\nc'), 'mixed');

    const preserved = processBulkLines('a\r\nb', {
      prefix: '- ',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none',
      preserveLineEnding: true,
    });
    assert.equal(preserved.lineEnding, 'crlf');
    assert.equal(preserved.output, '- a\r\n- b');

    const preservedCr = processBulkLines('a\rb', {
      prefix: '> ',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none',
      preserveLineEnding: true,
    });
    assert.equal(preservedCr.lineEnding, 'cr');
    assert.equal(preservedCr.output, '> a\r> b');
  });

  it('expands all dynamic template tokens correctly', () => {
    const line = 'Đăng ký mới';
    assert.equal(toSlug(line), 'dang-ky-moi');
    assert.equal(toSlug('  Hello, World! #2026  '), 'hello-world-2026');

    assert.equal(
      renderTokens('{n}|{N:03}|{i}|{i:02}|{slug}|{upper}|{lower}|{len}|{line}', 'Hi A', 2, 10),
      '12|012|2|02|hi-a|HI A|hi a|4|Hi A',
    );
    assert.equal(renderTokens('{n:04}', 'x', 0, 1), '0001');
    assert.equal(renderTokens('{len}', 'a😀b', 0, 1), '3');
    assert.equal(renderTokens('plain text', 'x', 0, 1), 'plain text');
    assert.equal(renderTokens('{unknown}', 'x', 0, 1), '{unknown}');
  });

  it('applies all quote and escape modes properly', () => {
    assert.equal(applyQuoteMode("a'b\\c", 'none'), "a'b\\c");
    assert.equal(applyQuoteMode("a'b\\c", 'single'), "'a\\'b\\\\c'");
    assert.equal(applyQuoteMode('a"b\\c', 'double'), '"a\\"b\\\\c"');
    assert.equal(applyQuoteMode('a`b\\c', 'backtick'), '`a\\`b\\\\c`');
    assert.equal(applyQuoteMode("O'Reilly\\x", 'sql'), "'O''Reilly\\x'");
  });

  it('produces valid outputs for all 8 real-world presets', () => {
    assert.equal(
      processBulkLines('a\nb', getPresetOptions('sql-in')).output,
      "IN (\n  'a',\n  'b'\n);",
    );
    assert.equal(
      processBulkLines("a\nit's", getPresetOptions('js-array')).output,
      "[\n  'a',\n  'it\\'s'\n]",
    );
    assert.equal(
      processBulkLines('Write docs\nShip app', getPresetOptions('md-checklist')).output,
      '- [ ] Write docs\n- [ ] Ship app',
    );
    assert.equal(
      processBulkLines('First\nSecond', getPresetOptions('numbered-list')).output,
      '01. First\n02. Second',
    );
    assert.equal(
      processBulkLines('One\nTwo', getPresetOptions('md-bullet')).output,
      '- One\n- Two',
    );
    assert.equal(
      processBulkLines(' alpha \n beta ', getPresetOptions('csv-quote')).output,
      '"alpha", "beta"',
    );
    assert.equal(
      processBulkLines('# comment\nAPI_KEY\nDB_HOST', getPresetOptions('env-export')).output,
      'export API_KEY=\nexport DB_HOST=',
    );
    assert.equal(
      processBulkLines('Home\nAbout', getPresetOptions('html-li')).output,
      '<ul>\n  <li>Home</li>\n  <li>About</li>\n</ul>',
    );
  });

  it('filters blank lines, comments, regex matches, and duplicates', () => {
    const input = [
      '  Alpha  ',
      'alpha',
      '',
      '   ',
      '# hash comment',
      '  // slash comment',
      'beta@example.com',
      'gamma@test.org',
      'BETA@example.com',
    ].join('\n');

    const resCaseInsensitive = processBulkLines(input, {
      prefix: '',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none',
      trimLines: true,
      skipBlank: true,
      skipHashComments: true,
      skipSlashComments: true,
      dedupe: true,
      caseSensitiveDedupe: false,
      regexFilter: '@example\\.com$',
      regexMode: 'keep',
      regexCaseInsensitive: true,
    });
    assert.equal(resCaseInsensitive.removedBlank, 2);
    assert.equal(resCaseInsensitive.removedComments, 2);
    assert.equal(resCaseInsensitive.removedRegex, 3);
    assert.equal(resCaseInsensitive.removedDuplicates, 1);
    assert.equal(resCaseInsensitive.output, 'beta@example.com');

    const resExclude = processBulkLines('keep-me\ndrop-1\ndrop-2', {
      prefix: '',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none',
      regexFilter: '^drop-',
      regexMode: 'exclude',
    });
    assert.equal(resExclude.output, 'keep-me');
    assert.equal(resExclude.removedRegex, 2);

    const resCaseSensitiveDedupe = processBulkLines('Apple\napple\nApple', {
      prefix: '',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none',
      dedupe: true,
      caseSensitiveDedupe: true,
    });
    assert.equal(resCaseSensitiveDedupe.output, 'Apple\napple');
    assert.equal(resCaseSensitiveDedupe.removedDuplicates, 1);
  });

  it('sorts lines naturally and by length', () => {
    const input = 'item10\nitem2\nitem1\nbb\na';
    const base = {
      prefix: '',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none' as const,
      locale: 'en',
    };

    assert.equal(
      processBulkLines(input, { ...base, sort: 'asc' }).output,
      'a\nbb\nitem1\nitem2\nitem10',
    );
    assert.equal(
      processBulkLines(input, { ...base, sort: 'desc' }).output,
      'item10\nitem2\nitem1\nbb\na',
    );
    assert.equal(
      processBulkLines(input, { ...base, sort: 'length-asc' }).output,
      'a\nbb\nitem2\nitem1\nitem10',
    );
    assert.equal(
      processBulkLines(input, { ...base, sort: 'length-desc' }).output,
      'item10\nitem2\nitem1\nbb\na',
    );
  });

  it('supports join presets and custom escaped joiners', () => {
    const base = {
      prefix: '',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none' as const,
    };
    assert.equal(processBulkLines('a\nb\nc', { ...base, joinPreset: 'comma' }).output, 'a, b, c');
    assert.equal(
      processBulkLines('a\nb\nc', { ...base, joinPreset: 'semicolon' }).output,
      'a; b; c',
    );
    assert.equal(processBulkLines('a\nb\nc', { ...base, joinPreset: 'pipe' }).output, 'a | b | c');
    assert.equal(
      processBulkLines('a\nb\nc', { ...base, joinPreset: 'custom', customJoiner: '\\t|\\n' }).output,
      'a\t|\nb\t|\nc',
    );
    assert.equal(decodeJoinerEscapes('a\\nb\\tc\\r\\nd\\\\e'), 'a\nb\tc\r\nd\\e');
  });

  it('suppresses trailing comma on the last line and preserves trailing spaces', () => {
    const res = processBulkLines('a\nb', {
      prefix: '',
      suffix: ',  ',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none',
      suppressLastComma: true,
    });
    assert.equal(res.output, 'a,  \nb  ');
  });

  it('caps preview rows at MAX_PREVIEW_ROWS while transforming all lines', () => {
    const lines = Array.from({ length: MAX_PREVIEW_ROWS + 15 }, (_, i) => `row-${i + 1}`).join('\n');
    const res = processBulkLines(lines, {
      prefix: '{n:03}: ',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none',
    });
    assert.equal(res.outputLines, MAX_PREVIEW_ROWS + 15);
    assert.equal(res.totalPreviewAvailable, MAX_PREVIEW_ROWS + 15);
    assert.equal(res.previewRows.length, MAX_PREVIEW_ROWS);
    assert.equal(res.previewRows[0].after, '001: row-1');
    assert.equal(res.previewRows[MAX_PREVIEW_ROWS - 1].after, `0${MAX_PREVIEW_ROWS}: row-${MAX_PREVIEW_ROWS}`);
  });

  it('counts multi-byte UTF-8 characters accurately', () => {
    assert.equal(countUtf8Bytes('Xin chào'), 9);
    const res = processBulkLines('chào', {
      prefix: '>> ',
      suffix: '',
      outerPrefix: '',
      outerSuffix: '',
      quoteMode: 'none',
    });
    assert.equal(res.inputBytes, 5);
    assert.equal(res.outputBytes, 8);
    assert.equal(res.byteDelta, 3);
  });

  it('throws typed LineProcessError for invalid regex and bounds violations', () => {
    assert.throws(
      () => processBulkLines('a\nb', { regexFilter: '[unclosed' }),
      (err: unknown) => err instanceof LineProcessError && err.code === 'invalid-regex',
    );

    assert.throws(
      () => processBulkLines('a\nb', { regexFilter: 'a'.repeat(MAX_REGEX_LENGTH + 1) }),
      (err: unknown) => err instanceof LineProcessError && err.code === 'regex-too-long',
    );

    assert.throws(
      () => processBulkLines('x'.repeat(MAX_INPUT_BYTES + 1)),
      (err: unknown) => err instanceof LineProcessError && err.code === 'too-large',
    );

    assert.throws(
      () => processBulkLines('\n'.repeat(MAX_LINES)),
      (err: unknown) => err instanceof LineProcessError && err.code === 'too-many-lines',
    );
  });
});
