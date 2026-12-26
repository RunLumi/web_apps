import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_JSON,
  MAX_JSON_BYTES,
  MAX_JSON_DEPTH,
  formatJsonInput,
  generateCode,
} from '../src/apps/json-to-go-rust/codegen.ts';

describe('json-to-go-rust codegen', () => {
  it('generates valid Go structs for default sample JSON', () => {
    const res = generateCode(DEFAULT_JSON, {
      target: 'go',
      rootName: 'UserResponse',
      omitEmpty: true,
      inlineNested: false,
      useAny: true,
    });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.fileName, 'user_response.go');
    assert.equal(res.stats.structCount, 3);
    assert.equal(res.stats.fieldCount, 12);
    assert.equal(res.stats.nullableCount, 1);
    assert.equal(res.stats.optionalCount, 0);

    assert.match(res.code, /type UserResponse struct \{/);
    assert.match(res.code, /\bID\s+int64\s+`json:"id,omitempty"`/);
    assert.match(res.code, /\bUserName\s+string\s+`json:"user_name,omitempty"`/);
    assert.match(res.code, /\bAPIURL\s+string\s+`json:"api_url,omitempty"`/);
    assert.match(res.code, /\bIsActive\s+bool\s+`json:"is_active,omitempty"`/);
    assert.match(res.code, /\bBalance\s+float64\s+`json:"balance,omitempty"`/);
    assert.match(res.code, /\bAddress\s+Address\s+`json:"address,omitempty"`/);
    assert.match(res.code, /\bPosts\s+\[\]Post\s+`json:"posts,omitempty"`/);
    assert.match(res.code, /type Address struct \{/);
    assert.match(res.code, /type Post struct \{/);
    assert.match(res.code, /\bSummary\s+\*string\s+`json:"summary,omitempty"`/);
  });

  it('matches the worked example in both Go and Rust modes', () => {
    const exampleJson =
      '{"user_id":1,"api_url":"https://example.com","type":"admin","posts":[{"id":1,"summary":"Hi"},{"id":2,"summary":null}]}';

    const goRes = generateCode(exampleJson, {
      target: 'go',
      rootName: 'Account',
      omitEmpty: true,
      inlineNested: false,
      useAny: true,
    });
    if (!goRes.ok) assert.fail(goRes.error);

    assert.match(goRes.code, /type Account struct \{/);
    assert.match(goRes.code, /\bUserID\s+int64\s+`json:"user_id,omitempty"`/);
    assert.match(goRes.code, /\bAPIURL\s+string\s+`json:"api_url,omitempty"`/);
    assert.match(goRes.code, /\bType\s+string\s+`json:"type,omitempty"`/);
    assert.match(goRes.code, /\bPosts\s+\[\]Post\s+`json:"posts,omitempty"`/);
    assert.match(goRes.code, /type Post struct \{/);
    assert.match(goRes.code, /\bID\s+int64\s+`json:"id,omitempty"`/);
    assert.match(goRes.code, /\bSummary\s+\*string\s+`json:"summary,omitempty"`/);

    const rustRes = generateCode(exampleJson, {
      target: 'rust',
      rootName: 'Account',
      pubFields: true,
    });
    if (!rustRes.ok) assert.fail(rustRes.error);

    assert.match(rustRes.code, /use serde::\{Deserialize, Serialize\};/);
    assert.match(rustRes.code, /#\[derive\(Debug, Clone, Serialize, Deserialize\)\]/);
    assert.match(rustRes.code, /pub struct Account \{/);
    assert.match(rustRes.code, /pub user_id: i64,/);
    assert.match(rustRes.code, /pub api_url: String,/);
    assert.match(rustRes.code, /pub r#type: String,/);
    assert.match(rustRes.code, /pub posts: Vec<Post>,/);
    assert.match(rustRes.code, /pub struct Post \{/);
    assert.match(rustRes.code, /pub id: i64,/);
    assert.match(rustRes.code, /pub summary: Option<String>,/);
  });

  it('respects Go initialisms including plurals and compounds', () => {
    const input = JSON.stringify({
      id: 1,
      api_url: 'https://example.com',
      http_status: 200,
      json_body: '{}',
      uuid: 'abc',
      user_ids: [1, 2],
      callback_urls: ['https://a.com'],
    });
    const res = generateCode(input, { target: 'go', rootName: 'Meta', omitEmpty: false });
    if (!res.ok) assert.fail(res.error);

    assert.match(res.code, /\bID\s+int64\s+`json:"id"`/);
    assert.match(res.code, /\bAPIURL\s+string\s+`json:"api_url"`/);
    assert.match(res.code, /\bHTTPStatus\s+int64\s+`json:"http_status"`/);
    assert.match(res.code, /\bJSONBody\s+string\s+`json:"json_body"`/);
    assert.match(res.code, /\bUUID\s+string\s+`json:"uuid"`/);
    assert.match(res.code, /\bUserIDs\s+\[\]int64\s+`json:"user_ids"`/);
    assert.match(res.code, /\bCallbackURLs\s+\[\]string\s+`json:"callback_urls"`/);
  });

  it('infers int64 vs float64 and widens mixed numeric arrays', () => {
    const input = JSON.stringify({
      count: 10,
      ratio: 0.75,
      scores: [1, 2.5, 3],
      ints: [1, 2, 3],
    });
    const goRes = generateCode(input, { target: 'go', rootName: 'Metrics', omitEmpty: false });
    if (!goRes.ok) assert.fail(goRes.error);

    assert.match(goRes.code, /\bCount\s+int64\b/);
    assert.match(goRes.code, /\bRatio\s+float64\b/);
    assert.match(goRes.code, /\bScores\s+\[\]float64\b/);
    assert.match(goRes.code, /\bInts\s+\[\]int64\b/);

    const rustRes = generateCode(input, { target: 'rust', rootName: 'Metrics', pubFields: true });
    if (!rustRes.ok) assert.fail(rustRes.error);

    assert.match(rustRes.code, /pub count: i64,/);
    assert.match(rustRes.code, /pub ratio: f64,/);
    assert.match(rustRes.code, /pub scores: Vec<f64>,/);
    assert.match(rustRes.code, /pub ints: Vec<i64>,/);
  });

  it('toggles omitempty, useAny, and inlineNested in Go', () => {
    const input = JSON.stringify({
      empty_arr: [],
      profile: { bio: 'hi' },
      note: null,
    });

    const inlineRes = generateCode(input, {
      target: 'go',
      rootName: 'Doc',
      omitEmpty: false,
      useAny: false,
      inlineNested: true,
    });
    if (!inlineRes.ok) assert.fail(inlineRes.error);

    assert.doesNotMatch(inlineRes.code, /omitempty/);
    assert.match(inlineRes.code, /\bEmptyArr\s+\[\]interface\{\}\s+`json:"empty_arr"`/);
    assert.match(inlineRes.code, /\bNote\s+interface\{\}\s+`json:"note"`/);
    assert.match(inlineRes.code, /\bProfile\s+struct \{/);
    assert.doesNotMatch(inlineRes.code, /type Profile struct/);
  });

  it('merges object keys across arrays and marks missing or null fields optional/nullable', () => {
    const input = JSON.stringify({
      items: [
        { id: 1, label: 'Alpha', extra: true },
        { id: 2, label: null },
      ],
    });

    const goRes = generateCode(input, { target: 'go', rootName: 'Response', omitEmpty: true });
    if (!goRes.ok) assert.fail(goRes.error);
    assert.equal(goRes.stats.nullableCount, 1);
    assert.equal(goRes.stats.optionalCount, 1);
    assert.match(goRes.code, /\bID\s+int64\b/);
    assert.match(goRes.code, /\bLabel\s+\*string\b/);
    assert.match(goRes.code, /\bExtra\s+\*bool\b/);

    const rustRes = generateCode(input, { target: 'rust', rootName: 'Response', pubFields: true });
    if (!rustRes.ok) assert.fail(rustRes.error);
    assert.match(rustRes.code, /pub id: i64,/);
    assert.match(rustRes.code, /pub label: Option<String>,/);
    assert.match(rustRes.code, /pub extra: Option<bool>,/);
  });

  it('handles Rust serde rename, keyword escaping, private fields, and serde_json::Value', () => {
    const input = JSON.stringify({
      userName: 'An',
      type: 'user',
      match: 'exact',
      ref: 'abc',
      self: 'root',
      'first-name': 'Nguyen',
      empty_list: [],
      mixed: [1, 'two', true],
      nothing: null,
    });
    const res = generateCode(input, {
      target: 'rust',
      rootName: 'Payload',
      pubFields: false,
    });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.fileName, 'payload.rs');
    assert.match(res.code, /\nstruct Payload \{/);
    assert.match(res.code, /#\[serde\(rename = "userName"\)\]\n {4}user_name: String,/);
    assert.doesNotMatch(res.code, /#\[serde\(rename = "type"\)\]/);
    assert.match(res.code, / {4}r#type: String,/);
    assert.match(res.code, / {4}r#match: String,/);
    assert.match(res.code, / {4}r#ref: String,/);
    assert.match(res.code, /#\[serde\(rename = "self"\)\]\n {4}self_: String,/);
    assert.match(res.code, /#\[serde\(rename = "first-name"\)\]\n {4}first_name: String,/);
    assert.match(res.code, / {4}empty_list: Vec<serde_json::Value>,/);
    assert.match(res.code, / {4}mixed: Vec<serde_json::Value>,/);
    assert.match(res.code, / {4}nothing: Option<serde_json::Value>,/);
  });

  it('handles top-level arrays in both Go and Rust', () => {
    const input = '[{"id": 1, "name": "A"}, {"id": 2, "name": "B"}]';
    const goRes = generateCode(input, { target: 'go', rootName: 'Users' });
    if (!goRes.ok) assert.fail(goRes.error);
    assert.match(goRes.code, /type Users \[\]User/);
    assert.match(goRes.code, /type User struct \{/);

    const rustRes = generateCode(input, { target: 'rust', rootName: 'Users', pubFields: true });
    if (!rustRes.ok) assert.fail(rustRes.error);
    assert.match(rustRes.code, /pub type Users = Vec<User>;/);
    assert.match(rustRes.code, /pub struct User \{/);
  });

  it('formats valid JSON and returns structured errors for invalid, empty, deep, or oversized input', () => {
    const formatted = formatJsonInput('{"a":1,"b":[2,3]}');
    if (!formatted.ok) assert.fail(formatted.error);
    assert.equal(formatted.code, '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}');

    const empty = generateCode('   ');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty');

    const invalid = generateCode('{\n  "a": 1,\n  "b":\n}');
    assert.equal(invalid.ok, false);
    if (!invalid.ok) {
      assert.equal(invalid.error, 'invalidJson');
      assert.ok(invalid.detail);
    }

    let deep = '1';
    for (let i = 0; i <= MAX_JSON_DEPTH + 1; i++) {
      deep = `{"a":${deep}}`;
    }
    const tooDeep = generateCode(deep);
    assert.equal(tooDeep.ok, false);
    if (!tooDeep.ok) assert.equal(tooDeep.error, 'maxDepth');

    const oversized = `{"s":"${'a'.repeat(MAX_JSON_BYTES)}"}`;
    const tooLarge = generateCode(oversized);
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) assert.equal(tooLarge.error, 'tooLarge');
  });

  it('renames Rust structs that would clash with Self, std types or serde derives', () => {
    const input = JSON.stringify({
      self: { a: 1 },
      string: { b: 'x' },
      option: { c: null },
      serialize: { d: true },
      deserialize: { e: 1 },
    });
    const res = generateCode(input, { target: 'rust', rootName: 'Vec' });
    if (!res.ok) assert.fail(res.error);
    assert.match(res.code, /pub struct Vec2 \{/);
    for (const name of ['Self2', 'String2', 'Option2', 'Serialize2', 'Deserialize2']) {
      assert.match(res.code, new RegExp(`pub struct ${name} \\{`));
    }
    assert.doesNotMatch(res.code, /struct (Self|String|Option|Serialize|Deserialize|Vec) /);
    assert.match(res.code, /pub b: String,/);
  });

  it('escapes the Rust 2024 keyword gen but leaves longer names alone', () => {
    const res = generateCode('{"gen":1,"genre":"a"}', { target: 'rust' });
    if (!res.ok) assert.fail(res.error);
    assert.match(res.code, /pub r#gen: i64,/);
    assert.match(res.code, /pub genre: String,/);
  });

  it('keeps a "-" key in Go tags instead of emitting the skip-field tag', () => {
    for (const omitEmpty of [false, true]) {
      const res = generateCode('{"-":1,"a-b":2}', { target: 'go', omitEmpty });
      if (!res.ok) assert.fail(res.error);
      assert.match(res.code, omitEmpty ? /json:"-,omitempty"/ : /json:"-,"/);
      assert.doesNotMatch(res.code, /json:"-"/);
      assert.match(res.code, omitEmpty ? /json:"a-b,omitempty"/ : /json:"a-b"/);
    }
  });

  it('leaves a key with a backtick unmapped, so the raw-string tag still compiles', () => {
    for (const omitEmpty of [false, true]) {
      const res = generateCode('{"a`b":1,"ok":2}', { target: 'go', rootName: 'Root', omitEmpty });
      if (!res.ok) assert.fail(res.error);

      assert.match(
        res.code,
        /^\t\/\/ Not mapped: JSON key "a`b" has characters that a Go json tag cannot hold; json:"-" skips this field\.\n\tAB int64 `json:"-"`$/m,
      );
      assert.match(
        res.code,
        omitEmpty ? /^\tOk int64 `json:"ok,omitempty"`$/m : /^\tOk int64 `json:"ok"`$/m,
      );
      // Each tag is one raw string with no backtick inside, so the backticks come in pairs.
      const outsideComments = res.code
        .split('\n')
        .filter((line) => !line.trimStart().startsWith('//'))
        .join('\n');
      assert.equal(outsideComments.split('`').length - 1, 4);
    }

    // Rust serde renames can hold any key, so the Rust output still maps it.
    const rust = generateCode('{"a`b":1}', { target: 'rust', rootName: 'Root', pubFields: false });
    if (!rust.ok) assert.fail(rust.error);
    assert.match(rust.code, /#\[serde\(rename = "a`b"\)\]\n {4}a_b: i64,/);
  });

  it('leaves a key with a comma unmapped, because encoding/json splits tag options at the comma', () => {
    for (const omitEmpty of [false, true]) {
      const res = generateCode('{"a,b":1}', { target: 'go', rootName: 'Root', omitEmpty });
      if (!res.ok) assert.fail(res.error);
      assert.match(
        res.code,
        /^\t\/\/ Not mapped: JSON key "a,b" contains a comma, which ends the name in a Go json tag; json:"-" skips this field\.\n\tAB int64 `json:"-"`$/m,
      );
      assert.doesNotMatch(res.code, /json:"a/);
    }

    // The same rule applies inside a nested struct, where the comment is indented one level deeper.
    const nested = generateCode('{"nested":{"a,b":1}}', {
      target: 'go',
      rootName: 'Root',
      inlineNested: true,
    });
    if (!nested.ok) assert.fail(nested.error);
    assert.match(nested.code, /^\t\t\/\/ Not mapped: JSON key "a,b" contains a comma/m);
    assert.match(nested.code, /^\t\tAB int64 `json:"-"`$/m);

    const rust = generateCode('{"a,b":1}', { target: 'rust', rootName: 'Root', pubFields: false });
    if (!rust.ok) assert.fail(rust.error);
    assert.match(rust.code, /#\[serde\(rename = "a,b"\)\]\n {4}a_b: i64,/);
  });

  it('leaves an empty key unmapped, because a Go json tag cannot name an empty key', () => {
    const res = generateCode('{"":1,"a":2}', { target: 'go', rootName: 'Root', omitEmpty: true });
    if (!res.ok) assert.fail(res.error);
    assert.match(
      res.code,
      /^\t\/\/ Not mapped: JSON key "" is empty, and a Go json tag cannot name an empty key; json:"-" skips this field\.\n\tField int64 `json:"-"`$/m,
    );
    assert.doesNotMatch(res.code, /json:",/);

    const rust = generateCode('{"":1}', { target: 'rust', rootName: 'Root', pubFields: false });
    if (!rust.ok) assert.fail(rust.error);
    assert.match(rust.code, /#\[serde\(rename = ""\)\]\n {4}field: i64,/);
  });

  it('leaves keys with quotes, backslashes or tabs unmapped instead of renaming them silently', () => {
    const input = JSON.stringify({ "it's": 1, 'say "hi"': 2, 'back\\slash': 3, 'tab\there': 4 });
    const res = generateCode(input, { target: 'go', rootName: 'Root', omitEmpty: true });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.code.split('// Not mapped: JSON key ').length - 1, 4);
    const outsideComments = res.code
      .split('\n')
      .filter((line) => !line.trimStart().startsWith('//'))
      .join('\n');
    const tagValues = [...outsideComments.matchAll(/json:"([^"`]*)"/g)].map((m) => m[1]);
    assert.deepEqual(tagValues, ['-', '-', '-', '-']);
  });

  it('keeps ordinary keys byte-for-byte, including Unicode letters and - _ . characters', () => {
    const res = generateCode('{"user_name":"a","first-name":"b","x.y":1,"naïve":true}', {
      target: 'go',
      rootName: 'Root',
      omitEmpty: false,
    });
    if (!res.ok) assert.fail(res.error);
    assert.equal(
      res.code,
      'type Root struct {\n\tUserName  string `json:"user_name"`\n\tFirstName string `json:"first-name"`\n\tXY        int64  `json:"x.y"`\n\tNaVe      bool   `json:"naïve"`\n}',
    );
  });

  it('aligns an inline nested struct without widening the fields around it', () => {
    const res = generateCode('{"ok":1,"nested":{"plain":"y","deeper_key":2},"x":true,"id":3}', {
      target: 'go',
      rootName: 'Root',
      omitEmpty: false,
      useAny: false,
      inlineNested: true,
    });
    if (!res.ok) assert.fail(res.error);
    assert.equal(
      res.code,
      [
        'type Root struct {',
        '\tOk     int64 `json:"ok"`',
        '\tNested struct {',
        '\t\tPlain     string `json:"plain"`',
        '\t\tDeeperKey int64  `json:"deeper_key"`',
        '\t} `json:"nested"`',
        '\tX  bool  `json:"x"`',
        '\tID int64 `json:"id"`',
        '}',
      ].join('\n'),
    );
  });

  it('aligns an inline array of structs and keeps its closing tag after one space', () => {
    const res = generateCode('{"items":[{"id":1,"label":"a"}],"total":2}', {
      target: 'go',
      rootName: 'Root',
      omitEmpty: false,
      useAny: false,
      inlineNested: true,
    });
    if (!res.ok) assert.fail(res.error);
    assert.equal(
      res.code,
      [
        'type Root struct {',
        '\tItems []struct {',
        '\t\tID    int64  `json:"id"`',
        '\t\tLabel string `json:"label"`',
        '\t} `json:"items"`',
        '\tTotal int64 `json:"total"`',
        '}',
      ].join('\n'),
    );
  });

  it('aligns an unmapped inline struct after its comment without padding its neighbors', () => {
    const res = generateCode('{"a,b":{"x":1},"c":2}', {
      target: 'go',
      rootName: 'Root',
      omitEmpty: false,
      useAny: false,
      inlineNested: true,
    });
    if (!res.ok) assert.fail(res.error);
    assert.equal(
      res.code,
      [
        'type Root struct {',
        '\t// Not mapped: JSON key "a,b" contains a comma, which ends the name in a Go json tag; json:"-" skips this field.',
        '\tAB struct {',
        '\t\tX int64 `json:"x"`',
        '\t} `json:"-"`',
        '\tC int64 `json:"c"`',
        '}',
      ].join('\n'),
    );
  });
});
