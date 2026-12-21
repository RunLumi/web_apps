import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert } from '../src/apps/json-to-csv/convert.ts';

const record = (columns: number) =>
  Object.fromEntries(Array.from({ length: columns }, (_, i) => ['c' + i, i]));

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
