import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_RULE,
  DEFAULT_SAMPLE,
  MAX_OUTPUT_LENGTH,
  MAX_PATTERN_LENGTH,
  MAX_RULES,
  MAX_SOURCE_LENGTH,
  PRESETS,
  createRule,
  runReplaceRules,
  unescapeReplacement,
  type PresetId,
} from '../src/apps/regex-find-replace/replacer.ts';

function getPreset(id: PresetId) {
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) {
    assert.fail(`Missing preset: ${id}`);
  }
  return preset;
}

test('worked example matches documented output and stats exactly', () => {
  const source = 'Ada Lovelace\nAlan Turing';
  const rule = createRule('r1', {
    find: '^(\\w+) (\\w+)$',
    replace: '$2, $1',
    mode: 'regex',
    flags: { g: true, i: false, m: true, s: false, u: false },
  });

  const res = runReplaceRules(source, [rule]);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.output, 'Lovelace, Ada\nTuring, Alan');
  assert.equal(res.stats.matchesFound, 2);
  assert.equal(res.stats.replacementsMade, 2);
  assert.equal(res.stats.linesChanged, 2);
  assert.equal(res.stats.lengthDelta, 2);
  assert.equal(res.warnings.length, 0);
  assert.deepEqual(
    res.matches.map((m) => ({ line: m.line, column: m.column, match: m.match, replacement: m.replacement })),
    [
      { line: 1, column: 1, match: 'Ada Lovelace', replacement: 'Lovelace, Ada' },
      { line: 2, column: 1, match: 'Alan Turing', replacement: 'Turing, Alan' },
    ],
  );
});

test('default sample and default rule transform contact lines cleanly', () => {
  const res = runReplaceRules(DEFAULT_SAMPLE, [DEFAULT_RULE]);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.stats.matchesFound, 3);
  assert.equal(res.stats.replacementsMade, 3);
  assert.equal(res.stats.linesChanged, 3);
  assert.match(res.output, /^Lovelace, Ada \(ada@example\.com\)/m);
  assert.match(res.output, /^Turing, Alan \(alan@example\.org\)/m);
  assert.match(res.output, /^Hopper, Grace \(grace@example\.net\)/m);
  assert.match(res.output, /Visit https:\/\/runlumi\.app for more tools\.$/);
});

test('plain text mode escapes regex metacharacters and keeps $ literal', () => {
  const rule = createRule('plain-1', {
    find: 'price ($1.00)+',
    replace: '$& = $1',
    mode: 'plain',
    flags: { g: true, i: false, m: false, s: false, u: false },
  });

  const res = runReplaceRules('Total price ($1.00)+ and price ($1.00)+.', [rule]);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.output, 'Total $& = $1 and $& = $1.');
  assert.equal(res.stats.matchesFound, 2);
});

test('plain text whole word works for ASCII and Unicode Vietnamese words', () => {
  const asciiRule = createRule('ascii', {
    find: 'cat',
    replace: 'fox',
    mode: 'plain',
    wholeWord: true,
    flags: { g: true, i: true, m: false, s: false, u: false },
  });
  const asciiRes = runReplaceRules('A Cat, concatenate, cats, and cat.', [asciiRule]);
  if (!asciiRes.ok) assert.fail(asciiRes.error);
  assert.equal(asciiRes.output, 'A fox, concatenate, cats, and fox.');
  assert.equal(asciiRes.stats.matchesFound, 2);

  const viRule = createRule('vi', {
    find: 'báo',
    replace: 'tạp chí',
    mode: 'plain',
    wholeWord: true,
    flags: { g: true, i: true, m: false, s: false, u: false },
  });
  const viRes = runReplaceRules('Đọc báo mới, không phải thôngbáo hay báo24h.', [viRule]);
  if (!viRes.ok) assert.fail(viRes.error);
  assert.equal(viRes.output, 'Đọc tạp chí mới, không phải thôngbáo hay báo24h.');
  assert.equal(viRes.stats.matchesFound, 1);
});

test('regex flags g, i, m, s, u behave accurately', () => {
  // Non-global replaces only first match
  const single = runReplaceRules('a b a', [
    createRule('r1', {
      find: 'a',
      replace: 'X',
      mode: 'regex',
      flags: { g: false, i: false, m: false, s: false, u: false },
    }),
  ]);
  if (!single.ok) assert.fail(single.error);
  assert.equal(single.output, 'X b a');
  assert.equal(single.stats.matchesFound, 1);

  // dotAll allows . to match newlines
  const dotAll = runReplaceRules('start\nmiddle\nend', [
    createRule('r2', {
      find: 'start.*end',
      replace: 'DONE',
      mode: 'regex',
      flags: { g: true, i: false, m: false, s: true, u: false },
    }),
  ]);
  if (!dotAll.ok) assert.fail(dotAll.error);
  assert.equal(dotAll.output, 'DONE');
});

test('named capture groups, $$, $&, and optional group replacement work', () => {
  const named = runReplaceRules('Minh Nguyen', [
    createRule('r1', {
      find: '^(?<first>\\p{L}+)\\s+(?<last>\\p{L}+)$',
      replace: '$<last>, $<first> [$$|$&]',
      mode: 'regex',
      flags: { g: true, i: false, m: true, s: false, u: true },
    }),
  ]);
  if (!named.ok) assert.fail(named.error);
  assert.equal(named.output, 'Nguyen, Minh [$|Minh Nguyen]');

  // Optional group + missing higher numbered group
  const opt = runReplaceRules('b', [
    createRule('r2', {
      find: '(a)|(b)',
      replace: '[$1][$2][$9]',
      mode: 'regex',
      flags: { g: true, i: false, m: false, s: false, u: false },
    }),
  ]);
  if (!opt.ok) assert.fail(opt.error);
  assert.equal(opt.output, '[][b][$9]');
});

test('escape sequence interpretation converts \\n, \\t, \\r, \\\\ only when enabled', () => {
  assert.equal(unescapeReplacement('a\\nb\\tc\\rd\\\\e\\x'), 'a\nb\tc\rd\\e\\x');

  const source = 'one,two';
  const withEscapes = runReplaceRules(source, [
    createRule('r1', {
      find: ',',
      replace: '\\n\\t',
      mode: 'plain',
      interpretEscapes: true,
    }),
  ]);
  if (!withEscapes.ok) assert.fail(withEscapes.error);
  assert.equal(withEscapes.output, 'one\n\ttwo');

  const withoutEscapes = runReplaceRules(source, [
    createRule('r2', {
      find: ',',
      replace: '\\n\\t',
      mode: 'plain',
      interpretEscapes: false,
    }),
  ]);
  if (!withoutEscapes.ok) assert.fail(withoutEscapes.error);
  assert.equal(withoutEscapes.output, 'one\\n\\ttwo');
});

test('multi-step rule chain runs sequentially and skips disabled rules', () => {
  const source = '  hello   world  ';
  const r1 = createRule('r1', {
    find: '[ \\t]{2,}',
    replace: ' ',
    mode: 'regex',
    flags: { g: true, i: false, m: false, s: false, u: false },
  });
  const r2Disabled = createRule('r2', {
    enabled: false,
    find: 'hello',
    replace: 'SHOULD_NOT_RUN',
    mode: 'plain',
  });
  const r3 = createRule('r3', {
    find: 'hello world',
    replace: 'HI',
    mode: 'plain',
  });

  const res = runReplaceRules(source, [r1, r2Disabled, r3]);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.output, ' HI ');
  assert.deepEqual(res.perRuleMatches, [3, 0, 1]);
  assert.equal(res.stats.activeRules, 2);
  assert.equal(res.highlightRuleIndex, 1);
  assert.equal(res.segments.filter((s) => s.matched).length, 3);
});

test('all built-in presets transform sample inputs correctly', () => {
  const stripHtml = runReplaceRules('<p>Hello <b>world</b></p>', [
    createRule('p1', getPreset('stripHtml')),
  ]);
  if (!stripHtml.ok) assert.fail(stripHtml.error);
  assert.equal(stripHtml.output, 'Hello world');

  const collapse = runReplaceRules('a   b\t\tc', [
    createRule('p2', getPreset('collapseSpaces')),
  ]);
  if (!collapse.ok) assert.fail(collapse.error);
  assert.equal(collapse.output, 'a b c');

  const swap = runReplaceRules('Nguyễn An\nGrace Hopper', [
    createRule('p3', getPreset('swapNames')),
  ]);
  if (!swap.ok) assert.fail(swap.error);
  assert.equal(swap.output, 'An, Nguyễn\nHopper, Grace');

  const eol = runReplaceRules('line1\r\nline2\rline3', [
    createRule('p4', getPreset('normalizeLineEndings')),
  ]);
  if (!eol.ok) assert.fail(eol.error);
  assert.equal(eol.output, 'line1\nline2\nline3');

  const blanks = runReplaceRules('a\n   \n\nb', [
    createRule('p5', getPreset('removeBlankLines')),
  ]);
  if (!blanks.ok) assert.fail(blanks.error);
  assert.equal(blanks.output, 'a\nb');

  const urls = runReplaceRules('Go to https://runlumi.app now', [
    createRule('p6', getPreset('wrapUrls')),
  ]);
  if (!urls.ok) assert.fail(urls.error);
  assert.equal(urls.output, 'Go to [https://runlumi.app](https://runlumi.app) now');
});

test('zero-length matches advance safely without infinite loops', () => {
  const lineStart = runReplaceRules('a\nb', [
    createRule('z1', {
      find: '^',
      replace: '- ',
      mode: 'regex',
      flags: { g: true, i: false, m: true, s: false, u: false },
    }),
  ]);
  if (!lineStart.ok) assert.fail(lineStart.error);
  assert.equal(lineStart.output, '- a\n- b');
  assert.ok(lineStart.warnings.includes('zeroLengthAdjusted'));
  assert.equal(lineStart.zeroLengthCount, 2);

  const emptyRepeat = runReplaceRules('a', [
    createRule('z2', {
      find: 'x*',
      replace: '_',
      mode: 'regex',
      flags: { g: true, i: false, m: false, s: false, u: false },
    }),
  ]);
  if (!emptyRepeat.ok) assert.fail(emptyRepeat.error);
  assert.equal(emptyRepeat.output, '_a_');
  assert.ok(emptyRepeat.warnings.includes('zeroLengthAdjusted'));

  // Unicode surrogate pair with u flag should not split emoji
  const emoji = runReplaceRules('😀', [
    createRule('z3', {
      find: '(?=.)',
      replace: '|',
      mode: 'regex',
      flags: { g: true, i: false, m: false, s: false, u: true },
    }),
  ]);
  if (!emoji.ok) assert.fail(emoji.error);
  assert.equal(emoji.output, '|😀');
});

test('match limit cap stops cleanly and avoids false truncation warnings', () => {
  const exact = runReplaceRules('a a', [
    createRule('r1', { find: 'a', replace: 'b', mode: 'plain' }),
  ], 2);
  if (!exact.ok) assert.fail(exact.error);
  assert.equal(exact.output, 'b b');
  assert.equal(exact.truncated, false);
  assert.equal(exact.warnings.length, 0);

  const over = runReplaceRules('a a a', [
    createRule('r2', { find: 'a', replace: 'b', mode: 'plain' }),
  ], 2);
  if (!over.ok) assert.fail(over.error);
  assert.equal(over.output, 'b b a');
  assert.equal(over.truncated, true);
  assert.ok(over.warnings.includes('matchLimitReached'));
});

test('validation errors return discriminated failures with ruleIndex', () => {
  const invalid = runReplaceRules('abc', [
    createRule('r1', { find: 'a', replace: 'b', mode: 'plain' }),
    createRule('r2', { find: '([unclosed', replace: '', mode: 'regex' }),
  ]);
  if (invalid.ok) assert.fail('Expected invalidRegex failure');
  assert.equal(invalid.error, 'invalidRegex');
  assert.equal(invalid.ruleIndex, 2);
  assert.ok(invalid.detail && invalid.detail.length > 0);

  const longSource = runReplaceRules('a'.repeat(MAX_SOURCE_LENGTH + 1), [createRule('r1')]);
  if (longSource.ok) assert.fail('Expected sourceTooLong failure');
  assert.equal(longSource.error, 'sourceTooLong');

  const longPattern = runReplaceRules('abc', [
    createRule('r1', { find: 'x'.repeat(MAX_PATTERN_LENGTH + 1), mode: 'plain' }),
  ]);
  if (longPattern.ok) assert.fail('Expected patternTooLong failure');
  assert.equal(longPattern.error, 'patternTooLong');
  assert.equal(longPattern.ruleIndex, 1);

  const manyRules = Array.from({ length: MAX_RULES + 1 }, (_, i) => createRule(`r${i}`));
  const tooMany = runReplaceRules('abc', manyRules);
  if (tooMany.ok) assert.fail('Expected tooManyRules failure');
  assert.equal(tooMany.error, 'tooManyRules');
});

test('line and column positions track CRLF and LF accurately', () => {
  const source = 'first\r\n  hit1\nhit2';
  const res = runReplaceRules(source, [
    createRule('r1', { find: 'hit\\d', replace: 'X', mode: 'regex' }),
  ]);
  if (!res.ok) assert.fail(res.error);
  assert.deepEqual(
    res.matches.map((m) => [m.match, m.line, m.column]),
    [
      ['hit1', 2, 3],
      ['hit2', 3, 1],
    ],
  );
});

test('output is capped instead of throwing on an expanding replacement', () => {
  const small = runReplaceRules('ab', [createRule('r1', { find: 'a', replace: "$'$'" })]);
  if (!small.ok) assert.fail(small.error);
  assert.equal(small.output, 'bbb');

  // Boundary: exactly the cap is allowed, one character more is not.
  const source = 'a'.repeat(10);
  const rule = createRule('r1', { find: 'a{10}', mode: 'regex' });
  const atCap = runReplaceRules(source, [{ ...rule, replace: 'x'.repeat(MAX_OUTPUT_LENGTH) }]);
  assert.equal(atCap.ok, true);
  const overCap = runReplaceRules(`${source}b`, [{ ...rule, replace: 'x'.repeat(MAX_OUTPUT_LENGTH) }]);
  assert.deepEqual(overCap, { ok: false, error: 'outputTooLong', ruleIndex: 1 });

  // Failure: this used to throw RangeError: Invalid string length.
  const huge = 'a'.repeat(MAX_SOURCE_LENGTH);
  for (const replace of ["$'", "$'".repeat(5_000)]) {
    const res = runReplaceRules(huge, [createRule('r1', { find: 'a', replace })]);
    assert.deepEqual(res, { ok: false, error: 'outputTooLong', ruleIndex: 1 });
  }
});

test('a later rule reports the match limit only when it had a match to skip', () => {
  const first = createRule('r1', { find: 'a', replace: 'b', mode: 'plain' });

  const nothingSkipped = runReplaceRules('a a', [first, createRule('r2', { find: 'zzz' })], 2);
  if (!nothingSkipped.ok) assert.fail(nothingSkipped.error);
  assert.equal(nothingSkipped.truncated, false);
  assert.deepEqual(nothingSkipped.warnings, []);

  const skipped = runReplaceRules('a a', [first, createRule('r2', { find: 'b' })], 2);
  if (!skipped.ok) assert.fail(skipped.error);
  assert.equal(skipped.output, 'b b');
  assert.equal(skipped.truncated, true);
  assert.deepEqual(skipped.warnings, ['matchLimitReached']);
  assert.deepEqual(skipped.perRuleMatches, [2, 0]);

  const invalid = runReplaceRules('a a', [first, createRule('r2', { find: '(' })], 2);
  if (invalid.ok) assert.fail('Expected invalidRegex failure');
  assert.equal(invalid.ruleIndex, 2);
});

test('plain whole word treats combining marks as part of the word', () => {
  const run = (source: string, find: string) => {
    const res = runReplaceRules(source, [
      createRule('r1', { find, replace: 'X', mode: 'plain', wholeWord: true }),
    ]);
    if (!res.ok) assert.fail(res.error);
    return res.output;
  };

  // Decomposed accent right after the match: "ba" is not a word inside "báo".
  const decomposed = 'báo'.normalize('NFD');
  assert.equal(run(`${decomposed} ba`, 'ba'), `${decomposed} X`);
  // Devanagari vowel sign after the match, and before it.
  assert.equal(run('की क', 'क'), 'की X');
  assert.equal(run('किताब ताब', 'ताब'), 'किताब X');
  // A variation selector after an emoji does not join the next or previous word.
  assert.equal(run('❤️cat', 'cat'), '❤️X');
  assert.equal(run('I ❤️ it', '❤'), 'I X\uFE0F it');
});

test('lines changed counts removed, added and rewritten lines, not shifted ones', () => {
  const changed = (source: string, find: string, replace: string) => {
    const res = runReplaceRules(source, [createRule('r1', { find, replace, interpretEscapes: true })]);
    if (!res.ok) assert.fail(res.error);
    return res.stats.linesChanged;
  };
  const ten = Array.from({ length: 10 }, (_, i) => `line ${i + 1}`).join('\n');

  assert.equal(changed(ten, '^line 2\\n', ''), 1, 'remove one line');
  assert.equal(changed('foo\nkeep\nfoo', 'foo', 'bar'), 2, 'change two lines');
  assert.equal(changed(ten, '^(line 2)$', '$1\\nnew'), 1, 'insert one line');
  assert.equal(changed(ten, '^line 2$', 'rewritten'), 1, 'rewrite one line');
  assert.equal(changed('a\nb c\nd', ' ', '\\n'), 2, 'split one line into two');
  assert.equal(changed('a\nb\nc\nd', 'b\\nc', 'b c'), 2, 'join two lines into one');
  assert.equal(changed(ten, 'line 2$', 'line 2'), 0, 'identical text');

  const blanks = runReplaceRules('a\n\nb\n   \nc\n\nd', [
    createRule('p1', getPreset('removeBlankLines')),
  ]);
  if (!blanks.ok) assert.fail(blanks.error);
  assert.equal(blanks.output, 'a\nb\nc\nd');
  assert.equal(blanks.stats.linesChanged, 3);

  // Reordered lines still change the text, so they are counted by position.
  assert.equal(changed('a\nb', '^(a)\\n(b)$', '$2\\n$1'), 2, 'swap two lines');
});
