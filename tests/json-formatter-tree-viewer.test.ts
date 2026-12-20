import assert from 'node:assert/strict';
import test from 'node:test';
import {
  JSON_PRESETS,
  MAX_JSON_INPUT_LENGTH,
  MAX_NESTING_DEPTH,
  autoFixJson,
  buildJsonTree,
  collectExpandablePaths,
  diagnoseJsonError,
  evaluateJsonPath,
  filterJsonTree,
  formatJsonInput,
  formatJsonPathSegment,
  locateOffset,
  sortJsonKeys,
  utf8ByteLength,
} from '../src/apps/json-formatter-tree-viewer/jsonTool.ts';

test('worked example matches documented exact outputs and telemetry', () => {
  const sample = '{\n  "user": { "name": "An", "active": true },\n  "tags": ["dev", "json"],\n}';
  const res = formatJsonInput(sample, { indent: '2', sortKeys: true, autoFix: true });

  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.autoFix.removedComments, 0);
  assert.equal(res.autoFix.removedTrailingCommas, 1);
  assert.equal(res.autoFix.changed, true);

  assert.equal(res.stats.rawBytes, 74);
  assert.equal(res.stats.outputBytes, 95);
  assert.equal(res.stats.minifiedBytes, 58);
  assert.equal(res.stats.maxDepth, 2);
  assert.equal(res.stats.totalKeys, 4);
  assert.equal(res.stats.objects, 2);
  assert.equal(res.stats.arrays, 1);
  assert.equal(res.stats.primitives, 4);
  assert.equal(res.stats.strings, 3);
  assert.equal(res.stats.booleans, 1);

  assert.equal(
    res.formatted,
    '{\n  "tags": [\n    "dev",\n    "json"\n  ],\n  "user": {\n    "active": true,\n    "name": "An"\n  }\n}',
  );
  assert.equal(res.minified, '{"tags":["dev","json"],"user":{"active":true,"name":"An"}}');

  const pathRes = evaluateJsonPath(res.value, '$.user.name');
  assert.equal(pathRes.ok, true);
  if (!pathRes.ok) return;
  assert.equal(pathRes.count, 1);
  assert.deepEqual(pathRes.matches[0], { path: '$.user.name', value: 'An' });
});

test('formats with 2 spaces, 4 spaces, tabs, and compact minify', () => {
  const input = '{"b":1,"a":[2,3]}';

  const two = formatJsonInput(input, { indent: '2', sortKeys: false, autoFix: false });
  assert.equal(two.ok && two.formatted, '{\n  "b": 1,\n  "a": [\n    2,\n    3\n  ]\n}');

  const four = formatJsonInput(input, { indent: '4', sortKeys: false, autoFix: false });
  assert.equal(four.ok && four.formatted, '{\n    "b": 1,\n    "a": [\n        2,\n        3\n    ]\n}');

  const tab = formatJsonInput(input, { indent: 'tab', sortKeys: false, autoFix: false });
  assert.equal(tab.ok && tab.formatted, '{\n\t"b": 1,\n\t"a": [\n\t\t2,\n\t\t3\n\t]\n}');

  const min = formatJsonInput(input, { indent: 'minify', sortKeys: false, autoFix: false });
  assert.equal(min.ok && min.formatted, '{"b":1,"a":[2,3]}');
  assert.equal(min.ok && min.stats.outputBytes, 17);
});

test('sortJsonKeys sorts nested objects recursively while preserving array order', () => {
  const sorted = sortJsonKeys({
    z: 1,
    a: [
      { d: 4, c: 3 },
      { b: 2, a: 1 },
    ],
  });

  assert.equal(
    JSON.stringify(sorted),
    '{"a":[{"c":3,"d":4},{"a":1,"b":2}],"z":1}',
  );
});

test('autoFixJson strips comments and trailing commas without corrupting strings', () => {
  const dirty = `{
  // Line comment
  "url": "https://example.com/v2/*not-a-comment*/,}",
  /* Block comment
     across lines */
  "escaped": "say \\"hi\\" // keep /* all */",
  "list": [1, 2, /* inner */ ],
}`;

  const fixed = autoFixJson(dirty);
  assert.equal(fixed.removedComments, 3);
  assert.equal(fixed.removedTrailingCommas, 2);
  assert.equal(fixed.changed, true);

  const parsed = JSON.parse(fixed.text) as { url: string; escaped: string; list: number[] };
  assert.equal(parsed.url, 'https://example.com/v2/*not-a-comment*/,}') ;
  assert.equal(parsed.escaped, 'say "hi" // keep /* all */');
  assert.deepEqual(parsed.list, [1, 2]);
});

test('starter presets parse cleanly (config preset with autoFix enabled)', () => {
  const api = formatJsonInput(JSON_PRESETS['api-response'].json, {
    indent: '2',
    sortKeys: false,
    autoFix: JSON_PRESETS['api-response'].defaultAutoFix,
  });
  assert.equal(api.ok, true);

  const configRaw = formatJsonInput(JSON_PRESETS['config-comments'].json, {
    indent: '2',
    sortKeys: false,
    autoFix: false,
  });
  assert.equal(configRaw.ok, false);

  const configFixed = formatJsonInput(JSON_PRESETS['config-comments'].json, {
    indent: '2',
    sortKeys: false,
    autoFix: JSON_PRESETS['config-comments'].defaultAutoFix,
  });
  assert.equal(configFixed.ok, true);
  if (configFixed.ok) {
    assert.equal(configFixed.autoFix.removedComments, 2);
    assert.equal(configFixed.autoFix.removedTrailingCommas, 4);
    const proxy = evaluateJsonPath(configFixed.value, JSON_PRESETS['config-comments'].samplePath);
    assert.equal(proxy.ok, true);
    if (proxy.ok) {
      assert.equal(proxy.matches[0]?.value, 'https://edge.example.com/a/*b*/c');
    }
  }

  const geo = formatJsonInput(JSON_PRESETS.geojson.json, {
    indent: '2',
    sortKeys: false,
    autoFix: false,
  });
  assert.equal(geo.ok, true);
});

test('pinpoint diagnostics identify exact line, column, caret snippet, and common hints', () => {
  const trailingComma = '{\n  "a": 1,\n}';
  const e1 = diagnoseJsonError(trailingComma);
  assert.equal(e1.hintCode, 'trailing-comma');
  assert.equal(e1.line, 2);
  assert.equal(e1.column, 9);
  assert.equal(e1.codeLine, '  "a": 1,');
  assert.equal(e1.pointerLine, '        ^');
  assert.ok(e1.snippet.includes('2 |   "a": 1,'));

  const singleQuote = "{\n  'name': 'Bob'\n}";
  const e2 = diagnoseJsonError(singleQuote);
  assert.equal(e2.hintCode, 'single-quotes');
  assert.equal(e2.line, 2);
  assert.equal(e2.column, 3);

  const unquoted = '{\n  name: "Bob"\n}';
  const e3 = diagnoseJsonError(unquoted);
  assert.equal(e3.hintCode, 'unquoted-key');
  assert.equal(e3.line, 2);
  assert.equal(e3.column, 3);

  const comment = '{\n  // oops\n  "a": 1\n}';
  const e4 = diagnoseJsonError(comment);
  assert.equal(e4.hintCode, 'comment');
  assert.equal(e4.line, 2);
  assert.equal(e4.column, 3);

  const missingColon = '{"a" 1}';
  assert.equal(diagnoseJsonError(missingColon).hintCode, 'missing-colon');

  const missingComma = '{"a": 1 "b": 2}';
  assert.equal(diagnoseJsonError(missingComma).hintCode, 'missing-comma');

  const unclosedString = '{"a": "hello\n}';
  assert.equal(diagnoseJsonError(unclosedString).hintCode, 'unclosed-string');

  const unclosedBrace = '{"a": 1';
  assert.equal(diagnoseJsonError(unclosedBrace).hintCode, 'unclosed-brace');

  const unclosedBracket = '[1, 2';
  assert.equal(diagnoseJsonError(unclosedBracket).hintCode, 'unclosed-bracket');

  const invalidEscape = '{"a": "\\x20"}';
  assert.equal(diagnoseJsonError(invalidEscape).hintCode, 'invalid-escape');

  const leadingZero = '{"a": 01}';
  assert.equal(diagnoseJsonError(leadingZero).hintCode, 'invalid-number');

  const nanVal = '{"a": NaN}';
  assert.equal(diagnoseJsonError(nanVal).hintCode, 'invalid-number');
});

test('locateOffset handles CRLF and long lines safely', () => {
  const crlf = 'line1\r\n"bad"';
  const loc = locateOffset(crlf, 8);
  assert.equal(loc.line, 2);
  assert.equal(loc.column, 2);

  const longLine = '"' + 'x'.repeat(160) + '"';
  const longLoc = locateOffset(longLine, 90);
  assert.ok(longLoc.codeLine.includes('...'));
  assert.ok(longLoc.pointerLine.endsWith('^'));
});

test('buildJsonTree generates exact JSONPaths and handles special keys', () => {
  assert.equal(formatJsonPathSegment('$', 'users'), '$.users');
  assert.equal(formatJsonPathSegment('$.users', 0), '$.users[0]');
  assert.equal(formatJsonPathSegment('$', 'first name'), "$['first name']");
  assert.equal(formatJsonPathSegment('$', "it's\\ok"), "$['it\\'s\\\\ok']");

  const tree = buildJsonTree({
    a: [{ b: 42 }],
    'spaced key': true,
  });

  assert.equal(tree.path, '$');
  assert.equal(tree.type, 'object');
  assert.equal(tree.children?.[0]?.path, '$.a');
  assert.equal(tree.children?.[0]?.children?.[0]?.path, '$.a[0]');
  assert.equal(tree.children?.[0]?.children?.[0]?.children?.[0]?.path, '$.a[0].b');
  assert.equal(tree.children?.[1]?.path, "$['spaced key']");

  const allExpandable = collectExpandablePaths(tree);
  assert.equal(allExpandable.has('$'), true);
  assert.equal(allExpandable.has('$.a'), true);
  assert.equal(allExpandable.has('$.a[0]'), true);
  assert.equal(allExpandable.has('$.a[0].b'), false);
});

test('filterJsonTree matches keys and values and returns expanded ancestor paths', () => {
  const tree = buildJsonTree({
    users: [
      { id: 1, name: 'An', email: 'an@example.com' },
      { id: 2, name: 'Binh', email: 'binh@example.com' },
    ],
    meta: { total: 2 },
  });

  const hit = filterJsonTree(tree, 'binh@');
  assert.equal(hit.matchCount, 1);
  assert.equal(hit.directMatches.has('$.users[1].email'), true);
  assert.equal(hit.expandedAncestors.has('$'), true);
  assert.equal(hit.expandedAncestors.has('$.users'), true);
  assert.equal(hit.expandedAncestors.has('$.users[1]'), true);
  assert.equal(hit.node?.children?.length, 1);

  const miss = filterJsonTree(tree, 'nonexistent-xyz');
  assert.equal(miss.node, null);
  assert.equal(miss.matchCount, 0);
});

test('evaluateJsonPath supports dots, brackets, negative indices, slices, wildcards, and recursion', () => {
  const data = {
    meta: { page: 1 },
    'first name': 'Lumi',
    users: [
      { id: 10, email: 'a@x.com' },
      { id: 20, email: 'b@x.com' },
      { id: 30, email: 'c@x.com' },
    ],
  };

  assert.deepEqual(evaluateJsonPath(data, '$.meta.page'), {
    ok: true,
    count: 1,
    matches: [{ path: '$.meta.page', value: 1 }],
  });

  assert.deepEqual(evaluateJsonPath(data, "$['first name']"), {
    ok: true,
    count: 1,
    matches: [{ path: "$['first name']", value: 'Lumi' }],
  });

  assert.deepEqual(evaluateJsonPath(data, '$.users[-1].id'), {
    ok: true,
    count: 1,
    matches: [{ path: '$.users[2].id', value: 30 }],
  });

  assert.deepEqual(evaluateJsonPath(data, '$.users[0:2].id'), {
    ok: true,
    count: 2,
    matches: [
      { path: '$.users[0].id', value: 10 },
      { path: '$.users[1].id', value: 20 },
    ],
  });

  const slice = evaluateJsonPath(data, '$.users[0:2]');
  assert.equal(slice.ok, true);
  if (slice.ok) {
    assert.equal(slice.count, 2);
    assert.equal(slice.matches[0]?.path, '$.users[0]');
    assert.equal(slice.matches[1]?.path, '$.users[1]');
  }

  const emails = evaluateJsonPath(data, '$.users[*].email');
  assert.equal(emails.ok, true);
  if (emails.ok) {
    assert.deepEqual(
      emails.matches.map((m) => m.value),
      ['a@x.com', 'b@x.com', 'c@x.com'],
    );
  }

  const rec = evaluateJsonPath(data, '$..id');
  assert.equal(rec.ok, true);
  if (rec.ok) {
    assert.deepEqual(
      rec.matches.map((m) => m.value),
      [10, 20, 30],
    );
  }

  assert.equal(evaluateJsonPath(data, '').ok, false);
  assert.equal(evaluateJsonPath(data, 'users[0]').ok, false);
  assert.equal(evaluateJsonPath(data, '$.users[').ok, false);
});

test('utf8ByteLength counts multibyte characters accurately', () => {
  assert.equal(utf8ByteLength('abc'), 3);
  assert.equal(utf8ByteLength('é'), 2);
  assert.equal(utf8ByteLength('Việt'), 6);
  assert.equal(utf8ByteLength('🚀'), 4);
});

test('enforces empty, oversized, and max-depth guards cleanly', () => {
  const empty = formatJsonInput('   \n  ', { indent: '2', sortKeys: false, autoFix: false });
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error.hintCode, 'empty');

  const huge = 'a'.repeat(MAX_JSON_INPUT_LENGTH + 1);
  const tooLarge = formatJsonInput(huge, { indent: '2', sortKeys: false, autoFix: false });
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) assert.equal(tooLarge.error.hintCode, 'too-large');

  const deep = '['.repeat(MAX_NESTING_DEPTH + 2) + '0' + ']'.repeat(MAX_NESTING_DEPTH + 2);
  const tooDeep = formatJsonInput(deep, { indent: '2', sortKeys: false, autoFix: false });
  assert.equal(tooDeep.ok, false);
  if (!tooDeep.ok) assert.equal(tooDeep.error.hintCode, 'max-depth');
});
