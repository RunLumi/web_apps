import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert } from '../src/apps/json-to-csv/convert.ts';

const record = (columns: number) =>
  Object.fromEntries(Array.from({ length: columns }, (_, i) => ['c' + i, i]));

test('a leading byte-order mark from a UTF-8 file is ignored', () => {
  assert.equal(convert('\uFEFF[{"a":1}]').csv, '"a"\r\n"1"');
  assert.equal(convert('\uFEFF{"a":1}').rows, 1);
  // Only one mark is removed, so a second one is still invalid JSON
  assert.throws(() => convert('\uFEFF\uFEFF[{"a":1}]'));
});

test('row limit accepts exactly 20,000 records and rejects one more', () => {
  const rows = Array.from({ length: 20_000 }, (_, i) => ({ id: i }));
  assert.equal(convert(JSON.stringify(rows)).rows, 20_000);
  assert.throws(() => convert(JSON.stringify([...rows, { id: 0 }])), /limit/);
});

test('cell limit accepts 240,000 cells and rejects 260,000 at the same row count', () => {
  const keys = 'abcdefghijkl'.split('');
  const twelve = Array.from({ length: 20_000 }, () => Object.fromEntries(keys.map((k) => [k, 0])));
  const result = convert(JSON.stringify(twelve));
  assert.equal(result.rows * result.columns, 240_000);
  const thirteen = Array.from({ length: 20_000 }, () =>
    Object.fromEntries([...keys, 'm'].map((k) => [k, 0])),
  );
  assert.throws(() => convert(JSON.stringify(thirteen)), /limit/);
});

test('column limit accepts exactly 200 columns and rejects 201', () => {
  assert.equal(convert(JSON.stringify(record(200))).columns, 200);
  assert.throws(() => convert(JSON.stringify(record(201))), /limit/);
});

test('nesting accepts 32 levels and rejects 33', () => {
  const nest = (depth: number): Record<string, unknown> => {
    let value: Record<string, unknown> = { v: 1 };
    for (let i = 0; i < depth; i++) value = { k: value };
    return value;
  };
  assert.equal(convert(JSON.stringify(nest(32))).columns, 1);
  assert.throws(() => convert(JSON.stringify(nest(33))), /limit/);
});

test('the 2 MB source limit counts UTF-8 bytes, not UTF-16 characters', () => {
  // Each "é" is one UTF-16 unit but two UTF-8 bytes, so 1,000,000 of them exceed 2 MB in bytes.
  assert.equal(convert(JSON.stringify([{ text: 'é'.repeat(999_000) }])).rows, 1);
  assert.throws(() => convert(JSON.stringify([{ text: 'é'.repeat(1_000_000) }])), /limit/);
});

test('invalid JSON and non-record shapes fail with the documented errors', () => {
  assert.throws(() => convert('{"a":'), SyntaxError);
  assert.throws(() => convert('["x"]'), /shape/);
  assert.throws(() => convert('[{"a":1}, 2]'), /shape/);
  assert.throws(() => convert('[{}]'), /shape/);
});

test('integers beyond 2^53 keep every digit in the CSV', () => {
  assert.equal(
    convert('[{"id": 12345678901234567890, "name": "x"}]').csv,
    '"id","name"\r\n"12345678901234567890","x"',
  );
  assert.equal(convert('[{"id": -9007199254740993}]').csv, '"id"\r\n"-9007199254740993"');
  assert.equal(
    convert('[{"user": {"id": 18446744073709551615}}]').csv,
    '"user.id"\r\n"18446744073709551615"',
  );
  assert.equal(
    convert('[{"ids": [12345678901234567890, 1]}]').csv,
    '"ids"\r\n"[12345678901234567890,1]"',
  );
});

test('safe integers, decimals and exponents keep their ordinary number output', () => {
  assert.equal(convert('[{"n": 9007199254740991}]').csv, '"n"\r\n"9007199254740991"');
  assert.equal(convert('[{"n": 0.1}]').csv, '"n"\r\n"0.1"');
  assert.equal(convert('[{"n": 1e21}]').csv, '"n"\r\n"1e+21"');
});

test('semicolon CSV writes top-level decimals with commas and leaves text and nested JSON alone', () => {
  assert.equal(convert('[{"price": 3.5, "qty": 2}]', ';').csv, '"price";"qty"\r\n"3,5";"2"');
  assert.equal(convert('[{"price": 3.5}]', ',').csv, '"price"\r\n"3.5"');
  assert.equal(convert('[{"n": -0.25, "t": "1.5"}]', ';').csv, '"n";"t"\r\n"-0,25";"1.5"');
  assert.equal(convert('[{"a": {"b": [1.5]}}]', ';').csv, '"a.b"\r\n"[1.5]"');
  assert.equal(convert('[{"id": 12345678901234567890}]', ';').csv, '"id"\r\n"12345678901234567890"');
});

test('big integers keep formula protection off and stay exact in the preview', () => {
  const { csv, preview } = convert('[{"id": -12345678901234567890}]');
  assert.equal(csv, '"id"\r\n"-12345678901234567890"');
  assert.equal(preview, '"id"\n"-12345678901234567890"');
});

test('the preview never ends with half of a surrogate pair', () => {
  // The 2,000-unit preview cut falls between the two halves of an emoji in the text cell.
  const { preview } = convert(JSON.stringify([{ x: 'a'.repeat(1994) + '😀' + 'b'.repeat(10) }]));
  assert.equal(preview.length, 1999);
  assert.doesNotMatch(preview, /[\uD800-\uDBFF]$/);
});

test('non-finite numbers are rejected inside arrays and nested objects instead of becoming null', () => {
  assert.equal(
    convert('[{"a": [1.7976931348623157e308, -0.5]}]').csv,
    '"a"\r\n"[1.7976931348623157e+308,-0.5]"',
  );
  assert.throws(() => convert('[{"a": 1e400}]'), /shape/);
  assert.throws(() => convert('[{"a": [1.8e308]}]'), /shape/);
  assert.throws(() => convert('[{"a": [-1e400]}]'), /shape/);
  assert.throws(() => convert('[{"a": [{"b": 1e400}]}]'), /shape/);
});

test('array nesting inside a value counts toward the 32-level limit', () => {
  const arrays = (depth: number) => '['.repeat(depth) + ']'.repeat(depth);
  assert.equal(convert('[{"a": ' + arrays(32) + '}]').columns, 1);
  assert.throws(() => convert('[{"a": ' + arrays(33) + '}]'), /limit/);
});

test('input too deep for the parser reports the limit instead of invalid JSON', () => {
  const deep = '[{"a": ' + '['.repeat(50_000) + ']'.repeat(50_000) + '}]';
  assert.throws(() => convert(deep), /limit/);
});

test('formula protection guards risky text and headers, only while it is on', () => {
  const cellOf = (value: string, safe = true) =>
    convert(JSON.stringify([{ v: value }]), ',', safe).csv.split('\r\n')[1];
  // Triggers: = + - @, tab, carriage return and line feed, the same signs at full width,
  // after optional spaces, C0/DEL/C1 control characters, or a UTF-8 BOM.
  for (const value of [
    '=1+1',
    '+1',
    '-1',
    '@SUM(A1)',
    '\t=1',
    '\r=1',
    '\n=1',
    '  =1',
    '\u0000=1',
    '\u0008+1',
    '\u001f-1',
    '\u007f@SUM(A1)',
    '\u0085=1',
    '\u009b=1',
    '\uFEFF=1',
    ' \uFEFF\u0000＝1',
    '＝1',
    '＋1',
    '－1',
    '＠x',
  ]) {
    assert.equal(cellOf(value), `"'${value}"`, JSON.stringify(value));
  }
  // Ordinary text, empty text and JSON numbers are written as they are.
  for (const value of ['a=1', 'plain', '']) assert.equal(cellOf(value), `"${value}"`);
  assert.equal(convert('[{"v":-5}]').csv.split('\r\n')[1], '"-5"');
  // Column names are guarded too, and turning protection off writes the text unchanged.
  assert.equal(convert(JSON.stringify([{ '=A1': 1 }])).csv.split('\r\n')[0], `"'=A1"`);
  assert.equal(convert(JSON.stringify([{ '\uFEFF=A1': 1 }])).csv.split('\r\n')[0], `"'\uFEFF=A1"`);
  assert.equal(cellOf('=1+1', false), '"=1+1"');
  assert.equal(cellOf('\uFEFF=1+1', false), '"\uFEFF=1+1"');
});

test('the English worked example produces the two columns and the single list cell it describes', () => {
  const en = JSON.parse(
    readFileSync(new URL('../src/apps/json-to-csv/locales/en.json', import.meta.url), 'utf8'),
  );
  const object = '{"city":{"name":"Huế"},"days":[1,2]}';
  assert.ok(en.example.includes(object), 'the English example quotes this object');
  const out = convert(object);
  assert.equal(out.rows, 1);
  assert.equal(out.columns, 2);
  assert.equal(out.csv, '"city.name","days"\r\n"Huế","[1,2]"');
});

test('every translated example quotes the same JSON object, so its columns can be checked', () => {
  const dir = new URL('../src/apps/json-to-csv/locales/', import.meta.url);
  const object = '{"city":{"name":"Huế"},"days":[1,2]}';
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const pack = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(pack.example.includes(object), `${file} example keeps the JSON object`);
  }
});

test('auto-detect parses JSON Lines (NDJSON) with nested fields, blank lines, CRLF, BOM and BigInts', () => {
  const input =
    '\uFEFF{"id":12345678901234567890,"user":{"name":"Lan"}}\r\n\r\n' +
    '  {"id":12345678901234567891,"user":{"name":"An"},"role":"ops"}  \n';
  const out = convert(input);
  assert.equal(out.format, 'jsonl');
  assert.equal(out.rows, 2);
  assert.equal(out.columns, 3);
  assert.equal(
    out.csv,
    '"id","user.name","role"\r\n"12345678901234567890","Lan",""\r\n"12345678901234567891","An","ops"',
  );
  assert.equal(convert('[{"id":1}]').format, 'json');
  assert.equal(convert('{"id":1}').format, 'json');
});

test('explicit jsonl mode accepts a single-line record while explicit json mode rejects NDJSON', () => {
  const single = convert('{"city":"Huế"}', ',', true, 'jsonl');
  assert.equal(single.format, 'jsonl');
  assert.equal(single.rows, 1);
  assert.equal(single.csv, '"city"\r\n"Huế"');

  const multi = '{"a":1}\n{"a":2}';
  assert.throws(() => convert(multi, ',', true, 'json'), SyntaxError);
  assert.equal(convert(multi, ',', true, 'jsonl').rows, 2);
  assert.equal(convert(multi, ';', true, 'jsonl').csv, '"a"\r\n"1"\r\n"2"');
});

test('JSON Lines enforces row limits, non-object rejection, formula guards and strict error handling', () => {
  const twentyThousand = Array.from({ length: 20_000 }, (_, i) => JSON.stringify({ i })).join('\n');
  assert.equal(convert(twentyThousand, ',', true, 'jsonl').rows, 20_000);
  assert.throws(() => convert(twentyThousand + '\n{"i":20000}', ',', true, 'jsonl'), /limit/);

  assert.throws(() => convert('{"a":1}\n[1,2]', ',', true, 'jsonl'), /shape/);
  assert.throws(() => convert('{"a":1}\n"text"', ',', true, 'jsonl'), /shape/);
  assert.throws(() => convert('{"a":1}\n{bad}', ',', true, 'auto'), SyntaxError);
  assert.throws(() => convert('{"a":\n', ',', true, 'auto'), SyntaxError);
  assert.throws(() => convert('   \n  ', ',', true, 'jsonl'), /shape/);

  const guarded = convert('{"v":"=1+1"}\n{"v":"+2"}', ',', true, 'jsonl');
  assert.equal(guarded.csv, '"v"\r\n"\'=1+1"\r\n"\'+2"');
});
