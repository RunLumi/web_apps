import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_OPTIONS,
  MAX_DEPTH,
  MAX_INPUT_BYTES,
  SAMPLE_ARRAY_JSON,
  SAMPLE_DOUBLE_ESCAPED,
  SAMPLE_ESCAPED,
  SAMPLE_JSON,
  SAMPLE_NDJSON,
  escapeAsJsonString,
  locateJsonError,
  processJson,
  reformatJsonText,
  utf8ByteLength,
  type ProcessOptions,
} from '../src/apps/json-minifier-escaper/jsonutil.ts';

function opts(overrides: Partial<ProcessOptions> = {}): ProcessOptions {
  return {
    ...DEFAULT_OPTIONS,
    transforms: {
      ...DEFAULT_OPTIONS.transforms,
      ...(overrides.transforms ?? {}),
    },
    ...overrides,
  };
}

describe('json-minifier-escaper', () => {
  it('matches the worked example numbers exactly', () => {
    const input = '{\n  "z": 1,\n  "a": null,\n  "city": "Ha Noi"\n}';

    const minified = processJson(input, opts({ mode: 'minify' }));
    if (!minified.ok) assert.fail(minified.error);
    assert.equal(minified.output, '{"z":1,"a":null,"city":"Ha Noi"}');
    assert.equal(minified.stats.inputBytes, 45);
    assert.equal(minified.stats.outputBytes, 32);
    assert.equal(minified.stats.deltaBytes, 13);
    assert.ok(Math.abs(minified.stats.savedFraction - 13 / 45) < 1e-12);
    assert.equal(minified.stats.depth, 1);
    assert.equal(minified.stats.keyCount, 3);

    const cleaned = processJson(
      input,
      opts({
        mode: 'minify',
        transforms: { sortKeys: true, removeNulls: true, removeEmpty: false },
      }),
    );
    if (!cleaned.ok) assert.fail(cleaned.error);
    assert.equal(cleaned.output, '{"city":"Ha Noi","z":1}');
    assert.equal(cleaned.stats.outputBytes, 23);
    assert.equal(cleaned.stats.deltaBytes, 22);
    assert.ok(Math.abs(cleaned.stats.savedFraction - 22 / 45) < 1e-12);
    assert.equal(cleaned.stats.keyCount, 2);

    const escaped = processJson(cleaned.output, opts({ mode: 'escape' }));
    if (!escaped.ok) assert.fail(escaped.error);
    assert.equal(escaped.escapeSource, 'json');
    assert.equal(escaped.output, '"{\\"city\\":\\"Ha Noi\\",\\\"z\\\":1}"');
    assert.equal(escaped.stats.inputBytes, 23);
    assert.equal(escaped.stats.outputBytes, 31);
    assert.equal(escaped.stats.deltaBytes, -8);
    assert.ok(Math.abs(escaped.stats.savedFraction - -8 / 23) < 1e-12);
  });

  it('minifies sample JSON and reports positive UTF-8 byte savings', () => {
    const res = processJson(SAMPLE_JSON, opts({ mode: 'minify' }));
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.fileName, 'minified.json');
    assert.ok(!res.output.includes('\n'));
    assert.ok(res.stats.outputBytes < res.stats.inputBytes);
    assert.ok(res.stats.depth >= 3);
    assert.ok(res.stats.keyCount >= 14);
  });

  it('counts multi-byte UTF-8 characters accurately', () => {
    assert.equal(utf8ByteLength('Việt Nam'), 10);
    const res = processJson('{"city":"Hà Nội"}', opts({ mode: 'minify' }));
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.stats.inputBytes, utf8ByteLength('{"city":"Hà Nội"}'));
    assert.equal(res.stats.outputBytes, res.stats.inputBytes);
    assert.equal(res.stats.deltaBytes, 0);
  });

  it('prettifies JSON with 2 spaces, 4 spaces, and tabs', () => {
    const compact = '{"a":1,"b":{"c":2}}';

    const p2 = processJson(compact, opts({ mode: 'prettify', indent: '2' }));
    if (!p2.ok) assert.fail(p2.error);
    assert.equal(p2.fileName, 'formatted.json');
    assert.equal(p2.output, '{\n  "a": 1,\n  "b": {\n    "c": 2\n  }\n}');

    const p4 = processJson(compact, opts({ mode: 'prettify', indent: '4' }));
    if (!p4.ok) assert.fail(p4.error);
    assert.equal(p4.output, '{\n    "a": 1,\n    "b": {\n        "c": 2\n    }\n}');

    const pt = processJson(compact, opts({ mode: 'prettify', indent: 'tab' }));
    if (!pt.ok) assert.fail(pt.error);
    assert.equal(pt.output, '{\n\t"a": 1,\n\t"b": {\n\t\t"c": 2\n\t}\n}');
  });

  it('keeps large integers, decimal text and key order when no cleanup transform is enabled', () => {
    const input = '{"id":12345678901234567890,"ratio":1.50,"z":1,"2":true}';

    const minified = processJson(input, opts({ mode: 'minify' }));
    if (!minified.ok) assert.fail(minified.error);
    assert.equal(minified.output, input);

    const pretty = processJson(input, opts({ mode: 'prettify', indent: '2' }));
    if (!pretty.ok) assert.fail(pretty.error);
    assert.equal(
      pretty.output,
      '{\n  "id": 12345678901234567890,\n  "ratio": 1.50,\n  "z": 1,\n  "2": true\n}',
    );

    const escaped = processJson(input, opts({ mode: 'escape' }));
    if (!escaped.ok) assert.fail(escaped.error);
    assert.equal(escaped.escapeSource, 'json');
    assert.equal(JSON.parse(escaped.output) as string, input);
  });

  it('reformatJsonText matches the JSON.stringify layout and keeps empty containers inline', () => {
    const source = '{"a":[1,{}],"b":{"c":[],"d":"x\\"y"},"e":null,"f":-1.5}';
    const value: unknown = JSON.parse(source);
    assert.equal(reformatJsonText(source, null), JSON.stringify(value));
    assert.equal(reformatJsonText(source, '  '), JSON.stringify(value, null, 2));
    assert.equal(reformatJsonText(source, '\t'), JSON.stringify(value, null, '\t'));
    assert.equal(reformatJsonText(' [ ] ', null), '[]');
  });

  it('sorts object keys deeply including inside arrays', () => {
    const input = '{"z":1,"b":[{"d":4,"a":1}],"a":2}';
    const res = processJson(
      input,
      opts({
        mode: 'minify',
        transforms: { sortKeys: true, removeNulls: false, removeEmpty: false },
      }),
    );
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.output, '{"a":2,"b":[{"a":1,"d":4}],"z":1}');
  });

  it('removes nulls and empty values recursively bottom-up while preserving root', () => {
    const input = JSON.stringify({
      keep: 'ok',
      zero: 0,
      flag: false,
      emptyStr: '',
      emptyArr: [],
      emptyObj: {},
      onlyNulls: { a: null, b: { c: null } },
      list: [1, null, '', [], {}, { x: null, y: '' }, 2],
    });

    const nullsOnly = processJson(
      input,
      opts({
        mode: 'minify',
        transforms: { sortKeys: false, removeNulls: true, removeEmpty: false },
      }),
    );
    if (!nullsOnly.ok) assert.fail(nullsOnly.error);
    const parsedNulls = JSON.parse(nullsOnly.output) as Record<string, unknown>;
    assert.deepEqual(parsedNulls.onlyNulls, { b: {} });
    assert.deepEqual(parsedNulls.list, [1, '', [], {}, { y: '' }, 2]);

    const both = processJson(
      input,
      opts({
        mode: 'minify',
        transforms: { sortKeys: true, removeNulls: true, removeEmpty: true },
      }),
    );
    if (!both.ok) assert.fail(both.error);
    assert.equal(both.output, '{"flag":false,"keep":"ok","list":[1,2],"zero":0}');

    const emptyRoot = processJson(
      '{"a":null,"b":""}',
      opts({
        mode: 'minify',
        transforms: { sortKeys: false, removeNulls: true, removeEmpty: true },
      }),
    );
    if (!emptyRoot.ok) assert.fail(emptyRoot.error);
    assert.equal(emptyRoot.output, '{}');
  });

  it('escapes valid JSON, raw text, Unicode non-ASCII, and supports omitting outer quotes', () => {
    const jsonEscaped = processJson(
      '{\n  "b": 1,\n  "a": "Hà Nội"\n}',
      opts({
        mode: 'escape',
        transforms: { sortKeys: true, removeNulls: false, removeEmpty: false },
      }),
    );
    if (!jsonEscaped.ok) assert.fail(jsonEscaped.error);
    assert.equal(jsonEscaped.escapeSource, 'json');
    assert.equal(jsonEscaped.output, '"{\\"a\\":\\"Hà Nội\\",\\"b\\":1}"');

    const unicodeEscaped = processJson(
      '{"city":"Việt"}',
      opts({ mode: 'escape', escapeUnicode: true, omitOuterQuotes: false }),
    );
    if (!unicodeEscaped.ok) assert.fail(unicodeEscaped.error);
    assert.ok(unicodeEscaped.output.includes('\\u1ec7'));
    assert.equal(JSON.parse(JSON.parse(unicodeEscaped.output) as string).city, 'Việt');

    const noQuotes = escapeAsJsonString('hello\n"world"', false, true);
    assert.equal(noQuotes, 'hello\\n\\"world\\"');

    const rawText = processJson('line1\nline2\t"end"', opts({ mode: 'escape' }));
    if (!rawText.ok) assert.fail(rawText.error);
    assert.equal(rawText.escapeSource, 'raw');
    assert.equal(rawText.output, '"line1\\nline2\\t\\"end\\""');
  });

  it('unescapes single-layer, double-layer, missing-quote, and plain text strings', () => {
    const single = processJson(SAMPLE_ESCAPED, opts({ mode: 'unescape', autoPrettifyUnescape: false }));
    if (!single.ok) assert.fail(single.error);
    assert.equal(single.unwrapPasses, 1);
    assert.equal(single.resultKind, 'json');
    assert.equal(single.assumedOuterQuotes, false);
    assert.equal(
      single.output,
      '{"service":"checkout-api","env":"prod","retries":3,"note":"line1\\nline2"}',
    );

    const dbl = processJson(
      SAMPLE_DOUBLE_ESCAPED,
      opts({ mode: 'unescape', autoPrettifyUnescape: true, indent: '2' }),
    );
    if (!dbl.ok) assert.fail(dbl.error);
    assert.equal(dbl.unwrapPasses, 2);
    assert.equal(dbl.resultKind, 'json');
    assert.deepEqual(JSON.parse(dbl.output), { id: 42, status: 'ok', city: 'Hà Nội' });

    const missingQuotes = processJson(
      '{\\"k\\":\\"v\\"}',
      opts({ mode: 'unescape', autoPrettifyUnescape: false }),
    );
    if (!missingQuotes.ok) assert.fail(missingQuotes.error);
    assert.equal(missingQuotes.assumedOuterQuotes, true);
    assert.equal(missingQuotes.unwrapPasses, 1);
    assert.equal(missingQuotes.output, '{"k":"v"}');

    const plainText = processJson('"line1\\nline2"', opts({ mode: 'unescape' }));
    if (!plainText.ok) assert.fail(plainText.error);
    assert.equal(plainText.resultKind, 'text');
    assert.equal(plainText.unwrapPasses, 1);
    assert.equal(plainText.output, 'line1\nline2');
    assert.equal(plainText.fileName, 'unescaped.txt');

    const alreadyJson = processJson('{"a":1}', opts({ mode: 'unescape', autoPrettifyUnescape: false }));
    if (!alreadyJson.ok) assert.fail(alreadyJson.error);
    assert.equal(alreadyJson.alreadyUnescaped, true);
    assert.equal(alreadyJson.unwrapPasses, 0);

    const badUnquoted = processJson('{foo: 1}', opts({ mode: 'unescape' }));
    assert.equal(badUnquoted.ok, false);
    if (badUnquoted.ok) assert.fail('Expected failure');
    assert.equal(badUnquoted.error, 'invalidEscape');
  });

  it('round-trips JSON array <-> NDJSON cleanly and ignores blank lines', () => {
    const toNdjson = processJson(
      SAMPLE_ARRAY_JSON,
      opts({ mode: 'ndjson', ndjsonDirection: 'to-ndjson' }),
    );
    if (!toNdjson.ok) assert.fail(toNdjson.error);
    assert.equal(toNdjson.fileName, 'data.ndjson');
    assert.equal(toNdjson.ndjsonCount, 3);
    assert.equal(toNdjson.output, SAMPLE_NDJSON);

    const withBlanks = `\n${SAMPLE_NDJSON.split('\n')[0]}\n\n${SAMPLE_NDJSON.split('\n')[1]}\n${SAMPLE_NDJSON.split('\n')[2]}\n`;
    const fromNdjson = processJson(
      withBlanks,
      opts({ mode: 'ndjson', ndjsonDirection: 'from-ndjson', indent: '2' }),
    );
    if (!fromNdjson.ok) assert.fail(fromNdjson.error);
    assert.equal(fromNdjson.fileName, 'array.json');
    assert.equal(fromNdjson.ndjsonCount, 3);
    assert.deepEqual(JSON.parse(fromNdjson.output), JSON.parse(SAMPLE_ARRAY_JSON));

    const notArray = processJson('{"a":1}', opts({ mode: 'ndjson', ndjsonDirection: 'to-ndjson' }));
    assert.equal(notArray.ok, false);
    if (notArray.ok) assert.fail('Expected notJsonArray');
    assert.equal(notArray.error, 'notJsonArray');

    const badLine = processJson(
      '{"ok":true}\n\n{bad:1}\n{"ok":false}',
      opts({ mode: 'ndjson', ndjsonDirection: 'from-ndjson' }),
    );
    assert.equal(badLine.ok, false);
    if (badLine.ok) assert.fail('Expected invalidNdjsonLine');
    assert.equal(badLine.error, 'invalidNdjsonLine');
    assert.equal(badLine.detail?.line, 3);
    assert.equal(badLine.detail?.tip, 'unquotedKey');
  });

  it('locates syntax errors with accurate line:column, snippet, caret, and friendly tips', () => {
    const cases: { source: string; tip: string }[] = [
      { source: '{\n  "a": 1,\n}', tip: 'trailingComma' },
      { source: "{'a': 'b'}", tip: 'singleQuotes' },
      { source: '{ foo: 1 }', tip: 'unquotedKey' },
      { source: '{\n  // comment\n  "a": 1\n}', tip: 'commentsNotAllowed' },
      { source: '{"a": undefined}', tip: 'jsKeyword' },
      { source: '{"a": "hello', tip: 'unclosedString' },
      { source: '{"a": 1', tip: 'unexpectedEnd' },
    ];

    for (const testCase of cases) {
      const res = processJson(testCase.source, opts({ mode: 'minify' }));
      assert.equal(res.ok, false, `Expected error for ${testCase.source}`);
      if (res.ok) assert.fail('unreachable');
      assert.equal(res.error, 'invalidJson');
      assert.ok(res.detail, 'Expected syntax error detail');
      assert.equal(res.detail.tip, testCase.tip, `Wrong tip for ${testCase.source}`);
      assert.ok(res.detail.line >= 1);
      assert.ok(res.detail.column >= 1);
      assert.ok(res.detail.caret.includes('^'));
    }

    const longLine = `{"a":"${'x'.repeat(120)}",}`;
    const longDetail = locateJsonError(
      longLine,
      new SyntaxError('Expected double-quoted property name in JSON at position 128'),
    );
    assert.ok(longDetail.snippet.length <= 74);
    assert.ok(longDetail.caret.endsWith('^'));
  });

  it('enforces empty, size, and max depth bounds cleanly', () => {
    const emptyRes = processJson('   \n\t  ', opts());
    assert.equal(emptyRes.ok, false);
    if (emptyRes.ok) assert.fail('Expected empty');
    assert.equal(emptyRes.error, 'empty');

    const huge = '"' + 'a'.repeat(MAX_INPUT_BYTES + 10) + '"';
    const largeRes = processJson(huge, opts());
    assert.equal(largeRes.ok, false);
    if (largeRes.ok) assert.fail('Expected tooLarge');
    assert.equal(largeRes.error, 'tooLarge');

    const deep = '['.repeat(MAX_DEPTH + 5) + '1' + ']'.repeat(MAX_DEPTH + 5);
    const deepRes = processJson(deep, opts());
    assert.equal(deepRes.ok, false);
    if (deepRes.ok) assert.fail('Expected maxDepth');
    assert.equal(deepRes.error, 'maxDepth');
  });
});
