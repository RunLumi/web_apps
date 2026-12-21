import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_OPTIONS,
  MAX_INPUT_CHARS,
  MAX_ITEMS,
  SAMPLE_PRESETS,
  SAMPLE_REVERSE_INPUT,
  convertList,
  escapeCodeSingleQuote,
  escapeHtml,
  escapeRegex,
  escapeSqlString,
  isStrictNumber,
  stripSurroundingQuotes,
  type ConvertOptions,
} from '../src/apps/column-to-csv-sql-in-converter/convert.ts';

function run(input: string, overrides: Partial<ConvertOptions> = {}) {
  return convertList(input, { ...DEFAULT_OPTIONS, ...overrides });
}

test('worked example: SQL IN with blanks, duplicates, and apostrophe escaping', () => {
  const input = ['ORD-1042', 'ORD-1045', 'ORD-1042', '', "O'Brien"].join('\n');
  const res = run(input, {
    format: 'sql-in-string',
    sqlDialect: 'ansi',
    trim: true,
    skipBlanks: true,
    stripQuotes: true,
    dedupe: true,
    chunkSize: 1000,
    columnName: '',
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.output, "IN ('ORD-1042', 'ORD-1045', 'O''Brien')");
  assert.equal(res.stats.inputLines, 5);
  assert.equal(res.stats.blanksSkipped, 1);
  assert.equal(res.stats.duplicatesRemoved, 1);
  assert.equal(res.stats.validItems, 3);
  assert.equal(res.stats.chunksGenerated, 1);
  assert.equal(res.stats.outputChars, 39);
  assert.equal(res.extension, 'sql');
  assert.ok(res.warnings.some((w) => w.code === 'stray-quote' && w.count === 1));
});

test('SQL quote escaping: ANSI vs MySQL backslash', () => {
  assert.equal(escapeSqlString("O'Brien\\West", 'ansi'), "O''Brien\\West");
  assert.equal(escapeSqlString("O'Brien\\West", 'mysql-backslash'), "O\\'Brien\\\\West");
  const res = run("O'Brien\\1", { format: 'sql-in-string', sqlDialect: 'mysql-backslash' });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.output, "IN ('O\\'Brien\\\\1')");
});

test('Oracle 1000-item chunking splits IN with OR and NOT IN with AND', () => {
  const ids = Array.from({ length: 2050 }, (_, i) => `ID-${i + 1}`).join('\n');
  const inRes = run(ids, {
    format: 'sql-in-string',
    columnName: 'order_id',
    chunkSize: 1000,
    sqlOperator: 'IN',
  });
  assert.equal(inRes.ok, true);
  if (!inRes.ok) return;
  assert.equal(inRes.stats.validItems, 2050);
  assert.equal(inRes.stats.chunksGenerated, 3);
  const parts = inRes.output.split('\nOR ');
  assert.equal(parts.length, 3);
  assert.ok(parts[0].startsWith("order_id IN ('ID-1',"));
  assert.ok(parts[2].startsWith("order_id IN ('ID-2001',"));
  assert.ok(inRes.warnings.some((w) => w.code === 'oracle-chunked' && w.count === 3));

  const notInRes = run(ids, {
    format: 'sql-in-string',
    columnName: 'order_id',
    chunkSize: 1000,
    sqlOperator: 'NOT IN',
  });
  assert.equal(notInRes.ok, true);
  if (!notInRes.ok) return;
  assert.equal(notInRes.output.split('\nAND ').length, 3);
});

test('Oracle limit exceeded warning when chunking disabled and >1000 items', () => {
  const ids = Array.from({ length: 1001 }, (_, i) => String(i + 1)).join('\n');
  const res = run(ids, { format: 'sql-in-number', chunkSize: 0 });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.stats.chunksGenerated, 1);
  assert.ok(res.warnings.some((w) => w.code === 'oracle-limit-exceeded' && w.count === 1001));
});

test('SQL numeric IN validates numbers and flags non-numeric outliers', () => {
  assert.equal(isStrictNumber('10042'), true);
  assert.equal(isStrictNumber('-3.14'), true);
  assert.equal(isStrictNumber('1e5'), true);
  assert.equal(isStrictNumber('SKU-BAD-99'), false);
  assert.equal(isStrictNumber('NaN'), false);
  assert.equal(isStrictNumber('Infinity'), false);

  const res = run(SAMPLE_PRESETS.skus.text, {
    format: 'sql-in-number',
    skipInvalidNumbers: true,
    sort: 'numeric-asc',
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.output, 'IN (10008, 10042, 15005, 20519, 30011, 40920)');
  assert.equal(res.stats.invalidFound, 2);
  assert.equal(res.stats.invalidSkipped, 2);
  assert.equal(res.stats.duplicatesRemoved, 1);
  assert.equal(res.stats.blanksSkipped, 1);
  assert.ok(res.warnings.some((w) => w.code === 'non-numeric' && w.count === 2));

  const keepInvalid = run(SAMPLE_PRESETS.skus.text, {
    format: 'sql-in-number',
    skipInvalidNumbers: false,
  });
  assert.equal(keepInvalid.ok, true);
  if (!keepInvalid.ok) return;
  assert.equal(keepInvalid.stats.invalidFound, 2);
  assert.equal(keepInvalid.stats.invalidSkipped, 0);
  assert.ok(keepInvalid.output.includes('SKU-BAD-99'));
});

test('SQL VALUES, JSON, Python/JS array, GraphQL, HTML li, and delimited formats', () => {
  const input = 'alpha\nbeta\nO\'Brien <1>';

  const values = run(input, { format: 'sql-values' });
  assert.equal(values.ok, true);
  if (values.ok) {
    assert.equal(values.output, "('alpha'), ('beta'), ('O''Brien <1>')");
  }

  const json = run(input, { format: 'json-array' });
  assert.equal(json.ok, true);
  if (json.ok) {
    assert.equal(json.output, '["alpha", "beta", "O\'Brien <1>"]');
    assert.equal(json.extension, 'json');
    assert.deepEqual(JSON.parse(json.output), ['alpha', 'beta', "O'Brien <1>"]);
  }

  const codeArr = run(input, { format: 'code-array' });
  assert.equal(codeArr.ok, true);
  if (codeArr.ok) {
    assert.equal(codeArr.output, "['alpha', 'beta', 'O\\'Brien <1>']");
  }

  const graphql = run('RED\nGREEN\nBLUE', { format: 'graphql' });
  assert.equal(graphql.ok, true);
  if (graphql.ok) {
    assert.equal(graphql.output, '[RED, GREEN, BLUE]');
  }

  const html = run('a & b\n<tag>', { format: 'html-li' });
  assert.equal(html.ok, true);
  if (html.ok) {
    assert.equal(html.output, '<li>a &amp; b</li>\n<li>&lt;tag&gt;</li>');
    assert.equal(html.extension, 'html');
  }

  const csv = run('a\nb\nc', {
    format: 'delimited',
    delimiterPreset: 'pipe',
    wrap: '"',
    prefix: 'ID_',
  });
  assert.equal(csv.ok, true);
  if (csv.ok) {
    assert.equal(csv.output, '"ID_a" | "ID_b" | "ID_c"');
  }
});

test('regex alternation escapes all regex metacharacters', () => {
  const input = 'foo.bar\n[a+b]\n(c*d)?\n^x$y\n\\z|w';
  assert.equal(escapeRegex('a.b*c+d?e^f$g(h)i[j]k{l}m|n\\o'), 'a\\.b\\*c\\+d\\?e\\^f\\$g\\(h\\)i\\[j\\]k\\{l\\}m\\|n\\\\o');
  const res = run(input, { format: 'regex' });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.output, '(foo\\.bar|\\[a\\+b\\]|\\(c\\*d\\)\\?|\\^x\\$y|\\\\z\\|w)');
  const re = new RegExp(`^${res.output}$`);
  for (const item of input.split('\n')) {
    assert.equal(re.test(item), true, `Regex must match literal ${item}`);
  }
  assert.equal(re.test('fooXbar'), false);
});

test('pipeline options: case transform before dedupe, strip quotes, sort modes, line wrapping', () => {
  const emails = run(SAMPLE_PRESETS.emails.text, {
    caseTransform: 'lower',
    dedupe: true,
    sort: 'asc',
    format: 'delimited',
    delimiterPreset: 'comma-space',
  });
  assert.equal(emails.ok, true);
  if (!emails.ok) return;
  // alice.nguyen and bob.tran each appear twice when lowercased
  assert.equal(emails.stats.duplicatesRemoved, 2);
  assert.equal(emails.stats.blanksSkipped, 1);
  assert.equal(emails.stats.validItems, 5);
  assert.equal(emails.items[0], 'alice.nguyen@example.com');
  assert.equal(emails.items[4], 'emma.vo@example.com');

  assert.equal(stripSurroundingQuotes("'ORD-10'"), 'ORD-10');
  assert.equal(stripSurroundingQuotes('"ORD-10"'), 'ORD-10');
  assert.equal(stripSurroundingQuotes("O'Brien"), "O'Brien");

  const wrapped = run('1\n2\n3\n4\n5', {
    format: 'sql-in-number',
    itemsPerLine: 2,
    dedupe: false,
  });
  assert.equal(wrapped.ok, true);
  if (!wrapped.ok) return;
  assert.equal(wrapped.output, 'IN (\n  1, 2,\n  3, 4,\n  5\n)');
});

test('SQL injection pattern detection emits advisory warning', () => {
  const input = ["admin' OR '1'='1", 'normal_user', 'test; DROP TABLE users;--'].join('\n');
  const res = run(input, { format: 'sql-in-string' });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.ok(res.warnings.some((w) => w.code === 'sql-injection-pattern' && w.count === 2));
});

test('reverse mode splits chunked SQL IN, quoted commas, escaped quotes, VALUES, and HTML li', () => {
  const rev = run(SAMPLE_REVERSE_INPUT, {
    direction: 'to-column',
    reverseDelimiter: 'auto',
    reverseUnwrapSql: true,
    reverseUnescapeSql: true,
    dedupe: true,
  });
  assert.equal(rev.ok, true);
  if (!rev.ok) return;
  assert.deepEqual(rev.items, [
    'ORD-10421',
    "O'Brien-2",
    'Smith, Jane',
    'ORD-10425',
    'ORD-10428',
    'ORD-10429',
  ]);
  assert.equal(rev.extension, 'txt');

  const revValues = run("VALUES ('a'), ('b'), ('c')", {
    direction: 'to-column',
    reverseUnwrapSql: true,
  });
  assert.equal(revValues.ok, true);
  if (revValues.ok) {
    assert.deepEqual(revValues.items, ['a', 'b', 'c']);
  }

  const revHtml = run('<li>one &amp; two</li>\n<li>three</li>', {
    direction: 'to-column',
    reverseUnwrapSql: true,
  });
  assert.equal(revHtml.ok, true);
  if (revHtml.ok) {
    assert.deepEqual(revHtml.items, ['one & two', 'three']);
  }
});

test('reverse mode handles quoted items containing parentheses inside IN clause', () => {
  const rev = run("SELECT * WHERE item IN ('SKU (A)', 'SKU (B)')", {
    direction: 'to-column',
    reverseUnwrapSql: true,
    reverseUnescapeSql: true,
  });
  assert.equal(rev.ok, true);
  if (!rev.ok) return;
  assert.deepEqual(rev.items, ['SKU (A)', 'SKU (B)']);
});

test('helper escapes and boundary/error handling', () => {
  assert.equal(escapeCodeSingleQuote("a'b\\c\nd"), "a\\'b\\\\c\\nd");
  assert.equal(escapeHtml('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');

  const empty = run('', { direction: 'to-list' });
  assert.equal(empty.ok, true);
  if (empty.ok) {
    assert.equal(empty.output, '');
    assert.equal(empty.stats.validItems, 0);
    assert.equal(empty.stats.chunksGenerated, 0);
  }

  const tooLong = run('a'.repeat(MAX_INPUT_CHARS + 1));
  assert.deepEqual(tooLong, { ok: false, error: 'limit-chars' });

  const tooMany = run(Array.from({ length: MAX_ITEMS + 1 }, () => 'x').join('\n'));
  assert.deepEqual(tooMany, { ok: false, error: 'limit-items' });

  const badChunk = run('a\nb', { chunkSize: -5 });
  assert.deepEqual(badChunk, { ok: false, error: 'invalid-chunk' });

  const badWrap = run('a\nb', { itemsPerLine: 999 });
  assert.deepEqual(badWrap, { ok: false, error: 'invalid-wrap' });
});
